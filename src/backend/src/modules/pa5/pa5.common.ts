import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  HttpException,
  NotFoundException,
} from "@nestjs/common";
import { createHash } from "node:crypto";
import { Prisma } from "@prisma/client";
import type { CurrentUser } from "@fithub/contracts";

export const hash = (value: string | Buffer) =>
  createHash("sha256").update(value).digest("hex");
export const invalid = (message = "Dữ liệu không hợp lệ.") =>
  new BadRequestException({ code: "VALIDATION_ERROR", message });
export const conflict = (code: string, message: string) =>
  new ConflictException({ code, message });
export const missing = (code: string) =>
  new NotFoundException({ code, message: "Không tìm thấy dữ liệu." });
export function requireRole(
  user: CurrentUser,
  roles: CurrentUser["role"][],
  code = "FORBIDDEN",
) {
  if (!roles.includes(user.role))
    throw new ForbiddenException({
      code,
      message: "Bạn không có quyền thực hiện thao tác này.",
    });
}
export function uuid(value: unknown): string {
  if (
    typeof value !== "string" ||
    !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
      value,
    )
  )
    throw invalid("ID phải là UUID hợp lệ.");
  return value.toLowerCase();
}
export function text(value: unknown, max: number, required = true) {
  if (value === undefined && !required) return "";
  if (
    typeof value !== "string" ||
    value.trim().length > max ||
    (required && !value.trim())
  )
    throw invalid(`Chuỗi phải có ${required ? 1 : 0}–${max} ký tự.`);
  return value.trim();
}
export function pageQuery(q: Record<string, unknown>) {
  const page = q.page === undefined ? 1 : Number(q.page);
  const pageSize = q.pageSize === undefined ? 20 : Number(q.pageSize);
  if (
    !Number.isSafeInteger(page) ||
    page < 1 ||
    page > 100000 ||
    !Number.isInteger(pageSize) ||
    pageSize < 1 ||
    pageSize > 50
  )
    throw invalid("Phân trang không hợp lệ (page >= 1, pageSize 1–50).");
  return { page, pageSize };
}
export async function lock(tx: Prisma.TransactionClient, key: string) {
  await tx.$queryRaw`SELECT 1 AS locked FROM pg_advisory_xact_lock(hashtextextended(${key}, 0))`;
}
// Persistent replay records; caller acquires its domain row lock after this lock.
export async function mutation<T>(
  tx: Prisma.TransactionClient,
  user: CurrentUser,
  action: string,
  requestId: string,
  payload: unknown,
  work: () => Promise<T>,
): Promise<T> {
  await lock(tx, `mutation:${user.id}:${action}:${requestId}`);
  const fingerprint = hash(JSON.stringify(payload));
  const key = { actorId: user.id, action, requestId };
  const existing = await tx.apiMutation.findUnique({
    where: { actorId_action_requestId: key },
  });
  if (existing) {
    if (existing.fingerprint !== fingerprint)
      throw conflict(
        "IDEMPOTENCY_KEY_REUSED",
        "requestId đã được dùng với dữ liệu khác.",
      );
    return existing.result as T;
  }
  const result = await work();
  await tx.apiMutation.create({
    data: {
      ...key,
      fingerprint,
      result: JSON.parse(JSON.stringify(result)) as Prisma.InputJsonValue,
    },
  });
  return result;
}
export function rateLimited() {
  return new HttpException(
    {
      code: "RATE_LIMITED",
      message: "Quá số yêu cầu cho phép. Vui lòng thử lại sau.",
    },
    429,
  );
}
