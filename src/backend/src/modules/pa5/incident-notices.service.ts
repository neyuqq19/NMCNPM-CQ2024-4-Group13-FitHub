import {
  Inject,
  Injectable,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
} from "@nestjs/common";
import type { CurrentUser, IncidentNoticeDto } from "@fithub/contracts";
import { PrismaService } from "../../database/prisma.service";
import {
  isFcmConfigured,
  PUSH_ADAPTER,
  type PushAdapter,
} from "../notifications/push.adapter";
import { pageQuery, requireRole } from "./pa5.common";

@Injectable()
export class IncidentNoticesService implements OnModuleInit, OnModuleDestroy {
  private timer?: ReturnType<typeof setInterval>;
  private running = false;
  private readonly log = new Logger(IncidentNoticesService.name);
  constructor(
    @Inject(PrismaService) private readonly db: PrismaService,
    @Inject(PUSH_ADAPTER) private readonly push: PushAdapter,
  ) {}
  onModuleInit() {
    if (process.env.INCIDENT_OUTBOX_ENABLED !== "true") return;
    this.timer = setInterval(() => {
      void this.dispatch().catch(() =>
        this.log.warn(
          "Incident outbox temporarily unavailable; durable events retained.",
        ),
      );
    }, 30000);
    this.timer.unref();
  }
  onModuleDestroy() {
    if (this.timer) clearInterval(this.timer);
  }
  async list(user: CurrentUser, q: Record<string, unknown>) {
    requireRole(user, ["ADMIN"]);
    const { page, pageSize } = pageQuery(q);
    const [rows, total] = await this.db.$transaction(
      [
        this.db.incidentNotice.findMany({
          orderBy: [{ createdAt: "desc" }, { id: "desc" }],
          skip: (page - 1) * pageSize,
          take: pageSize,
        }),
        this.db.incidentNotice.count(),
      ],
      { isolationLevel: "RepeatableRead" },
    );
    const items: IncidentNoticeDto[] = rows.map((n) => ({
      id: n.id,
      incidentId: n.incidentId,
      kind: n.kind,
      status: n.status,
      attempts: n.attempts,
      lastError: n.lastError,
      createdAt: n.createdAt.toISOString(),
    }));
    return {
      items,
      total,
      page,
      pageSize,
      pushMode: this.push.mode ?? (isFcmConfigured() ? "FCM" : "SIMULATED"),
    };
  }
  async dispatchByAdmin(user: CurrentUser) {
    requireRole(user, ["ADMIN"]);
    return this.dispatch();
  }
  async dispatch() {
    if (this.running)
      return {
        processed: 0,
        pushMode: this.push.mode ?? (isFcmConfigured() ? "FCM" : "SIMULATED"),
      };
    this.running = true;
    let processed = 0;
    try {
      const now = new Date();
      await this.db.incidentNotice.updateMany({
        where: {
          status: "PROCESSING",
          attempts: { gte: 5 },
          leaseUntil: { lte: now },
        },
        data: {
          status: "FAILED",
          leaseUntil: null,
          lastError: "MAX_ATTEMPTS_REACHED",
        },
      });
      const due = {
        status: { in: ["PENDING", "FAILED", "PROCESSING"] },
        attempts: { lt: 5 },
        OR: [{ leaseUntil: null }, { leaseUntil: { lte: now } }],
      };
      const rows = await this.db.incidentNotice.findMany({
        where: due,
        orderBy: { createdAt: "asc" },
        take: 20,
      });
      const adminDevices = rows.length
        ? await this.db.pushDevice.findMany({
            where: { enabled: true, user: { role: "ADMIN", status: "ACTIVE" } },
            select: { pushToken: true },
          })
        : [];
      for (const row of rows) {
        const claimNow = new Date();
        // A lease permits recovery after restart; conditional update prevents two workers claiming a row.
        const claimed = await this.db.incidentNotice.updateMany({
          where: {
            id: row.id,
            ...due,
            attempts: row.attempts,
            OR: [{ leaseUntil: null }, { leaseUntil: { lte: claimNow } }],
          },
          data: {
            status: "PROCESSING",
            leaseUntil: new Date(+claimNow + 60000),
            attempts: { increment: 1 },
          },
        });
        if (!claimed.count) continue;
        const attempt = row.attempts + 1;
        try {
          if (!adminDevices.length) throw new Error("NO_ADMIN_DEVICE");
          let failed = false;
          for (const device of adminDevices) {
            try {
              await this.push.sendPush({
                token: device.pushToken,
                title: "Sự cố thiết bị",
                body: "Có cập nhật phiếu sự cố cần kiểm tra.",
                data: { eventId: row.id, incidentId: row.incidentId },
              });
            } catch {
              // One stale/invalid device must not starve the remaining Admin devices.
              failed = true;
            }
          }
          // Retry partial failures under the existing lease/attempt policy.
          if (failed) throw new Error("PUSH_UNAVAILABLE");
          await this.db.incidentNotice.updateMany({
            where: { id: row.id, status: "PROCESSING", attempts: attempt },
            data: { status: "SENT", leaseUntil: null, lastError: null },
          });
        } catch {
          // Never persist provider error bodies or device tokens. Inbox/incident remain available.
          await this.db.incidentNotice.updateMany({
            where: { id: row.id, status: "PROCESSING", attempts: attempt },
            data: {
              status: "FAILED",
              leaseUntil: new Date(Date.now() + 60000),
              lastError: "PUSH_UNAVAILABLE",
            },
          });
        }
        processed++;
      }
      return {
        processed,
        pushMode: this.push.mode ?? (isFcmConfigured() ? "FCM" : "SIMULATED"),
      };
    } finally {
      this.running = false;
    }
  }
}
