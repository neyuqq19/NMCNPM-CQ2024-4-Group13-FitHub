import { Inject, Injectable, HttpException } from "@nestjs/common";
import type { Request } from "express";
import type { Prisma } from "@prisma/client";
import type {
  CurrentUser,
  EquipmentIncidentType,
  IncidentImageDto,
  IncidentPageDto,
  ReportedIncidentDto,
  EquipmentLookupDto,
} from "@fithub/contracts";
import { PrismaService } from "../../database/prisma.service";
import { transactionWithStartRetry } from "../../database/transaction";
import {
  conflict,
  hash,
  invalid,
  lock,
  missing,
  mutation,
  pageQuery,
  rateLimited,
  requireRole,
  text,
  uuid,
} from "./pa5.common";
import { CreateReporterIncidentDto, RejectIncidentDto, SupplementIncidentDto } from "./pa5.dto";

const MAX_IMAGE = 5 * 1024 * 1024;
const imageSelect = {
  id: true,
  mimeType: true,
  sizeBytes: true,
  expiresAt: true,
} as const;
const details = {
  equipment: { select: { code: true, name: true } },
  images: { select: imageSelect, orderBy: { id: "asc" as const } },
  supplements: {
    orderBy: [{ createdAt: "asc" as const }, { id: "asc" as const }],
  },
};
type IncidentRow = Prisma.EquipmentIncidentGetPayload<{
  include: typeof details;
}>;
const severities = {
  DAMAGE: "HIGH",
  ELECTRICAL: "HIGH",
  NOISE: "MEDIUM",
  OTHER: "MEDIUM",
} as const;
const imageDto = (image: {
  id: string;
  mimeType: string;
  sizeBytes: number;
  expiresAt: Date;
}): IncidentImageDto => ({
  ...image,
  expiresAt: image.expiresAt.toISOString(),
  contentPath: `/api/incidents/uploads/${image.id}/content`,
});
function toDto(row: IncidentRow): ReportedIncidentDto {
  return {
    id: row.id,
    equipmentId: row.equipmentId,
    equipmentCode: row.equipment.code,
    equipmentName: row.equipment.name,
    incidentType: row.incidentType,
    description: row.description,
    severity: row.severity,
    status: row.status,
    reportedAt: row.reportedAt.toISOString(),
    resolvedAt: row.resolvedAt?.toISOString() ?? null,
    resolutionNote: row.resolutionNote,
    images: row.images.map(imageDto),
    supplements: row.supplements.map((s) => ({
      id: s.id,
      description: s.description,
      createdAt: s.createdAt.toISOString(),
    })),
  };
}

@Injectable()
export class IncidentsService {
  now = () => new Date();
  constructor(@Inject(PrismaService) private readonly db: PrismaService) {}
  private async reporter(user: CurrentUser) {
    requireRole(user, ["MEMBER", "TRAINER"]);
    const profile =
      user.role === "MEMBER"
        ? await this.db.memberProfile.findUnique({
            where: { userId: user.id },
            select: { id: true },
          })
        : await this.db.trainerProfile.findUnique({
            where: { userId: user.id },
            select: { id: true },
          });
    if (!profile) requireRole(user, []);
  }
  async lookup(
    user: CurrentUser,
    q: Record<string, unknown>,
  ): Promise<EquipmentLookupDto> {
    await this.reporter(user);
    const hasCode = q.code !== undefined,
      hasQr = q.qrPayload !== undefined;
    if (hasCode === hasQr)
      throw invalid("Chỉ cung cấp một trong code hoặc qrPayload.");
    const where = hasCode
      ? { code: text(q.code, 100) }
      : { qrCodePayload: text(q.qrPayload, 1024) };
    const equipment = await this.db.equipment.findUnique({
      where,
      select: { id: true, code: true, name: true, zone: true, status: true },
    });
    if (!equipment) throw missing("EQUIPMENT_NOT_FOUND");
    if (equipment.status === "RETIRED")
      throw conflict("EQUIPMENT_RETIRED", "Thiết bị đã ngừng sử dụng.");
    return equipment;
  }
  async upload(user: CurrentUser, req: Request): Promise<IncidentImageDto> {
    await this.reporter(user);
    const mimeType = (req.headers["content-type"] || "")
      .split(";")[0]
      .trim()
      .toLowerCase();
    if (!["image/png", "image/jpeg", "image/webp"].includes(mimeType))
      throw new HttpException(
        {
          code: "IMAGE_TYPE_INVALID",
          message: "Chỉ nhận ảnh PNG/JPEG/WebP dạng binary.",
        },
        415,
      );
    const chunks: Buffer[] = [];
    let size = 0;
    let tooLarge = Number(req.headers["content-length"] || 0) > MAX_IMAGE;
    for await (const chunk of req) {
      const bytes = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
      size += bytes.length;
      if (size > MAX_IMAGE) tooLarge = true;
      // Drain an oversized body without retaining it, so clients receive the
      // documented 413 response rather than a reset while still uploading.
      if (!tooLarge) chunks.push(bytes);
    }
    if (tooLarge)
      throw new HttpException(
        { code: "IMAGE_TOO_LARGE", message: "Ảnh tối đa 5 MiB." },
        413,
      );
    const content = Buffer.concat(chunks);
    // Check container signatures, not just user-controlled Content-Type/extension.
    const png =
      content.length >= 33 &&
      content
        .subarray(0, 8)
        .equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])) &&
      content.toString("ascii", 12, 16) === "IHDR";
    const jpeg =
      content.length >= 4 &&
      content[0] === 255 &&
      content[1] === 216 &&
      content[content.length - 2] === 255 &&
      content[content.length - 1] === 217;
    const webp =
      content.length >= 20 &&
      content.toString("ascii", 0, 4) === "RIFF" &&
      content.toString("ascii", 8, 12) === "WEBP" &&
      content.readUInt32LE(4) + 8 === content.length;
    if (
      !(mimeType === "image/png"
        ? png
        : mimeType === "image/jpeg"
          ? jpeg
          : webp)
    )
      throw invalid("Nội dung ảnh không khớp định dạng.");
    return this.db.$transaction(async (tx) => {
      await lock(tx, `incident-reporter:${user.id}`);
      const now = this.now();
      if (
        (await tx.incidentImage.count({
          where: {
            uploadedById: user.id,
            createdAt: { gte: new Date(+now - 3600_000) },
          },
        })) >= 10
      )
        throw rateLimited();
      const image = await tx.incidentImage.create({
        data: {
          uploadedById: user.id,
          content,
          contentHash: hash(content),
          mimeType,
          sizeBytes: size,
          createdAt: now,
          expiresAt: new Date(+now + 30 * 60_000),
        },
        select: imageSelect,
      });
      return imageDto(image);
    });
  }
  async image(user: CurrentUser, rawId: string) {
    const id = uuid(rawId);
    // Authorize using metadata before loading potentially large binary content.
    const image = await this.db.incidentImage.findUnique({
      where: { id },
      select: {
        uploadedById: true,
        incidentId: true,
        expiresAt: true,
        incident: { select: { reportedById: true } },
      },
    });
    if (!image) throw missing("IMAGE_NOT_FOUND");
    if (
      user.role !== "ADMIN" &&
      (image.uploadedById !== user.id ||
        (image.incident && image.incident.reportedById !== user.id))
    )
      requireRole(user, []);
    if (!image.incidentId && image.expiresAt <= this.now())
      throw conflict("IMAGE_EXPIRED", "Ảnh chưa gắn phiếu đã hết hạn.");
    return this.db.incidentImage.findUniqueOrThrow({
      where: { id },
      select: { content: true, mimeType: true },
    });
  }
  private ids(values?: string[]) {
    if (values === undefined) return [];
    if (!Array.isArray(values) || values.length > 3)
      throw invalid("Tối đa 3 ảnh cho một phiếu.");
    const ids = values.map(uuid).sort();
    if (new Set(ids).size !== ids.length)
      throw invalid("ID ảnh không được trùng.");
    return ids;
  }
  private async attach(
    tx: Prisma.TransactionClient,
    user: CurrentUser,
    incidentId: string,
    ids: string[],
    now: Date,
  ) {
    const attached = await tx.incidentImage.count({ where: { incidentId } });
    if (attached + ids.length > 3)
      throw invalid("Tổng số ảnh trong phiếu không được vượt quá 3.");
    for (const id of ids) {
      await tx.$queryRaw`SELECT id FROM "IncidentImage" WHERE id = ${id}::uuid FOR UPDATE`;
      const image = await tx.incidentImage.findUnique({
        where: { id },
        select: { uploadedById: true, incidentId: true, expiresAt: true },
      });
      if (!image || image.uploadedById !== user.id)
        throw invalid("Ảnh không tồn tại hoặc không thuộc người gửi.");
      if (image.incidentId || image.expiresAt <= now)
        throw conflict(
          "IMAGE_UNAVAILABLE",
          "Ảnh đã được sử dụng hoặc hết hạn.",
        );
      await tx.incidentImage.update({ where: { id }, data: { incidentId } });
    }
  }
  private async rate(
    tx: Prisma.TransactionClient,
    user: CurrentUser,
    now: Date,
  ) {
    await lock(tx, `incident-reporter:${user.id}`);
    const count = await tx.apiMutation.count({
      where: {
        actorId: user.id,
        action: { in: ["INCIDENT_CREATE", "INCIDENT_SUPPLEMENT"] },
        createdAt: { gte: new Date(+now - 3600_000) },
      },
    });
    if (count >= 5) throw rateLimited();
  }
  async create(
    user: CurrentUser,
    body: CreateReporterIncidentDto,
  ): Promise<ReportedIncidentDto> {
    await this.reporter(user);
    const requestId = uuid(body?.requestId),
      equipmentId = uuid(body?.equipmentId);
    const type = body?.incidentType as EquipmentIncidentType;
    if (!Object.hasOwn(severities, type))
      throw invalid("Loại sự cố không hợp lệ.");
    const description =
      text(body?.description, 1000, type === "OTHER") || `Sự cố ${type}`;
    const ids = this.ids(body?.imageIds);
    return this.db.$transaction((tx) =>
      mutation(
        tx,
        user,
        "INCIDENT_CREATE",
        requestId,
        { equipmentId, type, description, ids },
        async () => {
          const now = this.now();
          await this.rate(tx, user, now);
          await tx.$queryRaw`SELECT id FROM "Equipment" WHERE id = ${equipmentId}::uuid FOR UPDATE`;
          const equipment = await tx.equipment.findUnique({
            where: { id: equipmentId },
          });
          if (!equipment) throw missing("EQUIPMENT_NOT_FOUND");
          if (equipment.status === "RETIRED")
            throw conflict("EQUIPMENT_RETIRED", "Thiết bị đã ngừng sử dụng.");
          if (
            equipment.status === "OUT_OF_ORDER" ||
            (await tx.equipmentIncident.findFirst({
              where: { equipmentId, status: "OPEN" },
            }))
          )
            throw conflict(
              "INCIDENT_ALREADY_OPEN",
              "Thiết bị đang có sự cố mở. Chỉ chủ phiếu được bổ sung phiếu của mình.",
            );
          const incident = await tx.equipmentIncident.create({
            data: {
              equipmentId,
              reportedById: user.id,
              incidentType: type,
              description,
              severity: severities[type],
            },
          });
          await this.attach(tx, user, incident.id, ids, now);
          await tx.equipment.update({
            where: { id: equipmentId },
            data: { status: "OUT_OF_ORDER" },
          });
          await tx.equipmentHistory.create({
            data: {
              equipmentId,
              actorId: user.id,
              action: "INCIDENT_REPORTED",
              fromStatus: equipment.status,
              toStatus: "OUT_OF_ORDER",
              note: description,
            },
          });
          await tx.auditLog.create({
            data: {
              actorId: user.id,
              entityType: "EquipmentIncident",
              entityId: incident.id,
              action: "REPORT_EQUIPMENT_INCIDENT",
              changedFields: ["status", "incidentType"],
            },
          });
          await tx.incidentNotice.create({
            data: { incidentId: incident.id, kind: "INCIDENT_REPORTED" },
          });
          return toDto(
            await tx.equipmentIncident.findUniqueOrThrow({
              where: { id: incident.id },
              include: details,
            }),
          );
        },
      ),
    );
  }
  async supplement(
    user: CurrentUser,
    rawId: string,
    body: SupplementIncidentDto,
  ): Promise<ReportedIncidentDto> {
    await this.reporter(user);
    const id = uuid(rawId),
      requestId = uuid(body?.requestId),
      description = text(body?.description, 1000);
    const ids = this.ids(body?.imageIds);
    return this.db.$transaction((tx) =>
      mutation(
        tx,
        user,
        "INCIDENT_SUPPLEMENT",
        requestId,
        { id, description, ids },
        async () => {
          const now = this.now();
          await this.rate(tx, user, now);
          // UC10 locks Equipment before Incident; use the same order for resolve races.
          const reference = await tx.equipmentIncident.findUnique({
            where: { id },
            select: { equipmentId: true },
          });
          if (!reference) throw missing("INCIDENT_NOT_FOUND");
          await tx.$queryRaw`SELECT id FROM "Equipment" WHERE id = ${reference.equipmentId}::uuid FOR UPDATE`;
          const incident = await tx.equipmentIncident.findUniqueOrThrow({
            where: { id },
          });
          if (incident.reportedById !== user.id) requireRole(user, []);
          if (incident.status !== "OPEN")
            throw conflict("INCIDENT_CLOSED", "Phiếu đã được xử lý.");
          await this.attach(tx, user, id, ids, now);
          await tx.incidentSupplement.create({
            data: { incidentId: id, reporterId: user.id, description },
          });
          await tx.equipmentHistory.create({
            data: {
              equipmentId: reference.equipmentId,
              actorId: user.id,
              action: "INCIDENT_SUPPLEMENTED",
              fromStatus: "OUT_OF_ORDER",
              toStatus: "OUT_OF_ORDER",
              note: description,
            },
          });
          await tx.incidentNotice.create({
            data: { incidentId: id, kind: "INCIDENT_SUPPLEMENTED" },
          });
          return toDto(
            await tx.equipmentIncident.findUniqueOrThrow({
              where: { id },
              include: details,
            }),
          );
        },
      ),
    );
  }
  async reject(user: CurrentUser, rawId: string, body: RejectIncidentDto): Promise<ReportedIncidentDto> {
    requireRole(user, ["ADMIN"]);
    const id = uuid(rawId), requestId = uuid(body.requestId), reason = text(body.reason, 1000);
    return transactionWithStartRetry(this.db, tx => mutation(tx, user, "INCIDENT_REJECT", requestId, { id, reason }, async () => {
      const ref = await tx.equipmentIncident.findUnique({ where: { id }, select: { equipmentId: true } });
      if (!ref) throw missing("INCIDENT_NOT_FOUND");
      // Same lock order as report/resolve: Equipment first, then Incident.
      await tx.$queryRaw`SELECT id FROM "Equipment" WHERE id = ${ref.equipmentId}::uuid FOR UPDATE`;
      const equipment = await tx.equipment.findUniqueOrThrow({ where: { id: ref.equipmentId } });
      const incident = await tx.equipmentIncident.findUniqueOrThrow({ where: { id } });
      if (incident.status !== "OPEN") throw conflict("INCIDENT_CLOSED", "Incident has already been processed.");
      await tx.equipmentIncident.update({ where: { id }, data: {
        status: "REJECTED", resolutionNote: reason, resolvedById: user.id, resolvedAt: this.now(),
      } });
      const remaining = await tx.equipmentIncident.count({ where: { equipmentId: equipment.id, status: "OPEN" } });
      const nextStatus = equipment.status === "OUT_OF_ORDER" && remaining === 0 ? "OPERATIONAL" : equipment.status;
      if (nextStatus !== equipment.status) await tx.equipment.update({ where: { id: equipment.id }, data: { status: nextStatus } });
      await tx.equipmentHistory.create({ data: { equipmentId: equipment.id, actorId: user.id,
        action: "INCIDENT_REJECTED", fromStatus: equipment.status, toStatus: nextStatus, note: reason } });
      await tx.auditLog.create({ data: { actorId: user.id, action: "INCIDENT_REJECT", entityType: "EquipmentIncident",
        entityId: id, changedFields: ["status", "resolutionNote", "resolvedById", "resolvedAt"], reason } });
      return toDto(await tx.equipmentIncident.findUniqueOrThrow({ where: { id }, include: details }));
    }));
  }
  async detail(user: CurrentUser, rawId: string): Promise<ReportedIncidentDto> {
    const id = uuid(rawId);
    const row = await this.db.equipmentIncident.findUnique({
      where: { id },
      include: details,
    });
    if (!row) throw missing("INCIDENT_NOT_FOUND");
    if (user.role !== "ADMIN" && row.reportedById !== user.id)
      requireRole(user, []);
    return toDto(row);
  }
  async list(
    user: CurrentUser,
    q: Record<string, unknown>,
  ): Promise<IncidentPageDto> {
    requireRole(user, ["ADMIN", "MEMBER", "TRAINER"]);
    const { page, pageSize } = pageQuery(q);
    if (
      q.status !== undefined &&
      (typeof q.status !== "string" ||
        !["OPEN", "RESOLVED", "REJECTED"].includes(q.status))
    )
      throw invalid("Trạng thái phiếu không hợp lệ.");
    const where: Prisma.EquipmentIncidentWhereInput = {
      ...(user.role !== "ADMIN" ? { reportedById: user.id } : {}),
      ...(q.status
        ? { status: q.status as "OPEN" | "RESOLVED" | "REJECTED" }
        : {}),
      ...(q.equipmentId ? { equipmentId: uuid(q.equipmentId) } : {}),
    };
    return this.db.$transaction(
      async (tx) => {
        const [rows, total] = await Promise.all([
          tx.equipmentIncident.findMany({
            where,
            include: details,
            orderBy: [{ reportedAt: "desc" }, { id: "desc" }],
            skip: (page - 1) * pageSize,
            take: pageSize,
          }),
          tx.equipmentIncident.count({ where }),
        ]);
        return { items: rows.map(toDto), total, page, pageSize };
      },
      { isolationLevel: "RepeatableRead" },
    );
  }
}
