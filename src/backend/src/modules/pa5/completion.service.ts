import { Inject, Injectable, Logger, OnModuleInit } from "@nestjs/common";
import { createHmac, randomInt, randomUUID, timingSafeEqual } from "node:crypto";
import type {
  CompletionQrDto,
  CompletionResultDto,
  CurrentUser,
} from "@fithub/contracts";
import { Prisma } from "@prisma/client";
import { PrismaService } from "../../database/prisma.service";
import { toAppointmentDto } from "../pt-bookings/pt-bookings.service";
import {
  conflict,
  hash,
  invalid,
  missing,
  mutation,
  requireRole,
  text,
  uuid,
} from "./pa5.common";

const MANUAL_CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const MANUAL_CODE_LENGTH = 5;

function generateManualCode(): string {
  let out = "";
  for (let i = 0; i < MANUAL_CODE_LENGTH; i++) {
    out += MANUAL_CODE_ALPHABET[randomInt(0, MANUAL_CODE_ALPHABET.length)];
  }
  return out;
}

function normalizeManualCode(raw: string): string {
  return raw.replace(/[\s-]+/g, "").toUpperCase();
}

const include = {
  slot: true,
  trainer: {
    select: {
      id: true,
      trainerCode: true,
      userId: true,
      user: { select: { displayName: true } },
    },
  },
  member: {
    select: {
      id: true,
      memberCode: true,
      userId: true,
      user: { select: { displayName: true } },
    },
  },
} satisfies Prisma.AppointmentInclude;

@Injectable()
export class CompletionService implements OnModuleInit {
  now = () => new Date();
  private secret = "";
  private commission = 50000;
  constructor(@Inject(PrismaService) private readonly db: PrismaService) {}
  onModuleInit() {
    // A stable development key supports restart tests. Never allow it in production.
    this.secret =
      process.env.PT_COMPLETION_SECRET ||
      (process.env.NODE_ENV === "production"
        ? ""
        : "fithub-local-completion-development-only-2026");
    if (!process.env.PT_COMPLETION_SECRET && process.env.NODE_ENV !== "production")
      new Logger(CompletionService.name).warn("PT_COMPLETION_SECRET is using the development fallback; configure a private secret before deployment.");
    if (this.secret.length < 32)
      throw new Error("PT_COMPLETION_SECRET must have at least 32 characters.");
    const amount = process.env.PT_COMMISSION_PER_SESSION_VND ?? "50000";
    if (
      !/^\d+$/.test(amount) ||
      !Number.isSafeInteger(Number(amount)) ||
      Number(amount) > 2147483647
    )
      throw new Error(
        "PT_COMMISSION_PER_SESSION_VND must be a non-negative 32-bit integer VND.",
      );
    this.commission = Number(amount);
  }
  private sign(value: string) {
    return createHmac("sha256", this.secret).update(value).digest("hex");
  }
  private async appointment(tx: Prisma.TransactionClient, id: string) {
    await tx.$queryRaw`SELECT id FROM "Appointment" WHERE id = ${id}::uuid FOR UPDATE`;
    const a = await tx.appointment.findUnique({ where: { id }, include });
    if (!a) throw missing("APPOINTMENT_NOT_FOUND");
    return a;
  }
  private checkTime(
    a: {
      status: string;
      ptSessionState: string;
      slot: { endTime: Date; startTime: Date };
    },
    now: Date,
  ) {
    if (a.status !== "CONFIRMED" || a.ptSessionState !== "HELD")
      throw conflict(
        "APPOINTMENT_NOT_CONFIRMED",
        "Lịch đã được xử lý hoặc không còn buổi PT được giữ.",
      );
    if (a.slot.endTime > now || +a.slot.endTime - +a.slot.startTime < 3600_000)
      throw conflict(
        "SESSION_NOT_ENDED",
        "Chỉ xác nhận sau khi ca dự kiến đủ 60 phút đã kết thúc.",
      );
  }
  async issue(user: CurrentUser, rawId: string): Promise<CompletionQrDto> {
    requireRole(user, ["TRAINER"]);
    const id = uuid(rawId);
    return this.db.$transaction(async (tx) => {
      const a = await this.appointment(tx, id);
      if (a.trainer.userId !== user.id) requireRole(user, []);
      const now = this.now();
      this.checkTime(a, now);
      // Bound database growth when a client repeatedly requests fresh QR codes.
      if (
        (await tx.completionChallenge.count({
          where: {
            appointmentId: id,
            issuedAt: { gte: new Date(+now - 60_000) },
          },
        })) >= 10
      )
        throw conflict(
          "QR_RATE_LIMITED",
          "Chỉ cấp tối đa 10 mã/phút cho một lịch.",
        );
      await tx.completionChallenge.updateMany({
        where: { appointmentId: id, consumedAt: null, revokedAt: null },
        data: { revokedAt: now },
      });
      const expiresAt = new Date(+now + 60_000);
      const challengeId = randomUUID();
      const value = `FHC1.${id}.${a.trainerId}.${challengeId}.${+now}.${+expiresAt}`;
      const qrPayload = `${value}.${this.sign(value)}`;
      const manualCode = generateManualCode();
      await tx.completionChallenge.create({
        data: {
          id: challengeId,
          appointmentId: id,
          payloadHash: hash(qrPayload),
          manualCodeHash: hash(manualCode),
          issuedAt: now,
          expiresAt,
        },
      });
      return {
        appointmentId: id,
        qrPayload,
        manualCode,
        serverNow: now.toISOString(),
        expiresAt: expiresAt.toISOString(),
      };
    });
  }
  async confirm(
    user: CurrentUser,
    rawId: string,
    body: { requestId?: unknown; qrPayload?: unknown },
  ): Promise<CompletionResultDto> {
    requireRole(user, ["MEMBER"]);
    const id = uuid(rawId),
      requestId = uuid(body?.requestId),
      payload = text(body?.qrPayload, 1024).trim();
    const manualCandidate = normalizeManualCode(payload);
    const isManualCode =
      !payload.startsWith("FHC1.") &&
      /^[A-Z0-9]{5}$/.test(manualCandidate);
    // Never persist the raw QR or manual code, even inside replay records.
    return this.db.$transaction((tx) =>
      mutation(
        tx,
        user,
        "PT_COMPLETION",
        requestId,
        { id, qrHash: hash(isManualCode ? `M:${manualCandidate}` : payload) },
        async () => {
          const a = await this.appointment(tx, id);
          if (a.member.userId !== user.id) requireRole(user, []);
          const now = this.now();
          this.checkTime(a, now);
          let c;
          if (isManualCode) {
            c = await tx.completionChallenge.findFirst({
              where: {
                appointmentId: id,
                manualCodeHash: hash(manualCandidate),
              },
              orderBy: { issuedAt: "desc" },
            });
            if (!c)
              throw conflict("QR_INVALID", "Mã xác nhận không hợp lệ.");
          } else {
            const parts = payload.split(".");
            if (
              parts.length !== 7 ||
              parts[0] !== "FHC1" ||
              parts[1] !== id ||
              parts[2] !== a.trainerId ||
              !/^[a-f0-9]{64}$/.test(parts[6])
            )
              throw conflict("QR_INVALID", "Mã xác nhận không hợp lệ.");
            const signature = this.sign(parts.slice(0, 6).join("."));
            if (!timingSafeEqual(Buffer.from(signature), Buffer.from(parts[6])))
              throw conflict("QR_INVALID", "Mã xác nhận không hợp lệ.");
            let challengeId: string;
            try {
              challengeId = uuid(parts[3]);
            } catch {
              throw conflict("QR_INVALID", "Mã xác nhận không hợp lệ.");
            }
            c = await tx.completionChallenge.findUnique({
              where: { id: challengeId },
            });
            if (!c || c.appointmentId !== id || c.payloadHash !== hash(payload))
              throw conflict("QR_INVALID", "Mã xác nhận không hợp lệ.");
          }
          if (c.consumedAt || c.revokedAt)
            throw conflict(
              "QR_ALREADY_USED",
              "Mã xác nhận đã dùng hoặc bị thu hồi.",
            );
          if (+c.expiresAt <= +now || +c.issuedAt > +now)
            throw conflict("QR_EXPIRED", "Mã xác nhận đã hết hạn.");
          const updated = await tx.appointment.update({
            where: { id },
            data: {
              status: "COMPLETED",
              ptSessionState: "CONSUMED",
              completedAt: now,
            },
            include,
          });
          const commission = await tx.commissionAccrual.create({
            data: {
              appointmentId: id,
              trainerId: a.trainerId,
              amountVnd: this.commission,
              createdAt: now,
            },
          });
          await tx.completionChallenge.update({
            where: { id: c.id },
            data: { consumedAt: now },
          });
          await tx.reminder.updateMany({
            where: {
              sourceType: "APPOINTMENT",
              sourceId: id,
              status: "PENDING",
            },
            data: { status: "CANCELLED" },
          });
          await tx.auditLog.create({
            data: {
              actorId: user.id,
              action: "COMPLETE_PT_SESSION",
              entityType: "Appointment",
              entityId: id,
              changedFields: ["status", "ptSessionState", "completedAt"],
            },
          });
          return {
            appointment: toAppointmentDto(updated),
            completedAt: now.toISOString(),
            commission: {
              id: commission.id,
              status: "ACCRUED" as const,
              amountVnd: commission.amountVnd,
            },
          };
        },
      ),
    );
  }
}
