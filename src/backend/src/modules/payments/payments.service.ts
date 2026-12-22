import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  HttpException,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
} from "@nestjs/common";
import type {
  CreateVNPayUrlResponse,
  CurrentUser,
  InvoiceDto,
  MyPaymentDto,
  PaymentDetailDto,
  ReconcilePaymentRequest,
  VNPayReturnTarget,
} from "@fithub/contracts";
import { PrismaService } from "../../database/prisma.service";
import { gymClock } from "../check-ins/eligibility";
import { NotificationsService } from "../notifications/notifications.service";
import { InvoiceAdapter } from "./invoice.adapter";
import { VNPayAdapter } from "./vnpay.adapter";
import { makeTxnRef, parseTxnRef, type VnpCallback } from "./vnpay.crypto";
import {
  evaluateGrant,
  grantPaidOrder,
  lockPaymentChain,
  type GrantBlock,
} from "./grant-paid-order";
import {
  includePayment,
  toInvoiceDto,
  toMyPaymentDto,
  toPaymentDto,
} from "./payment.mapper";

/** Kết quả trả cho VNPay (RspCode theo tài liệu IPN) kèm mã HTTP và mã lỗi nội bộ. */
export interface IpnResult {
  httpStatus: number;
  RspCode: string;
  Message: string;
  code?: string;
}
type OnlineOutcome = "GRANTED" | "REVIEW" | "DUPLICATE" | "DUPLICATE_FLAGGED";

function conflict(code: string, message: string): never {
  throw new ConflictException({ code, message });
}
function missing(): never {
  throw new NotFoundException({
    code: "PAYMENT_NOT_FOUND",
    message: "Không tìm thấy giao dịch.",
  });
}
/** Chuẩn hóa IP gửi VNPay (IPv4); mặc định 127.0.0.1. */
export function clientIp(ip?: string): string {
  const v = (ip || "").replace(/^::ffff:/, "");
  return /^\d{1,3}(\.\d{1,3}){3}$/.test(v) ? v : "127.0.0.1";
}
/** Chỉ giữ tham số vnp_* dạng chuỗi/số; mảng hoặc đối tượng bị từ chối. */
export function flattenVnpQuery(
  input: Record<string, unknown> | undefined,
): Record<string, string> | null {
  const out: Record<string, string> = {};
  for (const [key, value] of Object.entries(input ?? {})) {
    if (!key.startsWith("vnp_")) continue;
    if (typeof value === "string") out[key] = value;
    else if (typeof value === "number" || typeof value === "boolean")
      out[key] = String(value);
    else return null;
  }
  return out;
}
const safeLog = (v: unknown) =>
  String(v ?? "")
    .slice(0, 60)
    .replace(/[^\w-]/g, "?");

@Injectable()
export class PaymentsService {
  private readonly log = new Logger(PaymentsService.name);
  constructor(
    @Inject(PrismaService) private readonly db: PrismaService,
    @Inject(VNPayAdapter) private readonly vnpay: VNPayAdapter,
    @Inject(InvoiceAdapter) private readonly invoices: InvoiceAdapter,
    @Inject(NotificationsService)
    private readonly notifications: NotificationsService,
  ) {}

  private requireAdmin(user: CurrentUser) {
    if (user.role !== "ADMIN")
      throw new ForbiddenException({
        code: "ROLE_FORBIDDEN",
        message: "Chỉ Admin có quyền thực hiện thao tác này.",
      });
  }
  private async load(id: string) {
    const p = await this.db.payment.findUnique({
      where: { id },
      include: includePayment,
    });
    if (!p) missing();
    return p;
  }
  /** Admin xem mọi giao dịch; hội viên chỉ xem giao dịch của mình (không lộ giao dịch người khác). */
  private async loadAuthorized(user: CurrentUser, id: string) {
    const p = await this.load(id);
    if (user.role === "ADMIN") return p;
    if (user.role === "MEMBER" && p.membership.member.userId === user.id)
      return p;
    return missing();
  }
  private async dto(id: string): Promise<PaymentDetailDto> {
    return toPaymentDto(await this.load(id));
  }

  /** Tự động đóng các đơn VNPay PENDING đã quá hạn vnpExpiresAt để không kẹt overlap. */
  async expireOverdueVNPayForUser(
    memberUserId: string,
    excludePaymentId?: string,
    now = new Date(),
  ): Promise<number> {
    const overdue = await this.db.payment.findMany({
      where: {
        status: "PENDING",
        method: "VNPAY",
        vnpExpiresAt: { lte: now },
        ...(excludePaymentId ? { id: { not: excludePaymentId } } : {}),
        membership: { member: { userId: memberUserId } },
      },
      select: { id: true },
      take: 20,
    });
    let expiredCount = 0;
    for (const item of overdue) {
      try {
        const closed = await this.db.$transaction(
          async (tx) => {
            const p = await lockPaymentChain(tx, item.id);
            if (
              !p ||
              p.status !== "PENDING" ||
              p.method !== "VNPAY" ||
              !p.vnpExpiresAt ||
              p.vnpExpiresAt > now
            ) {
              return false;
            }
            await tx.payment.update({
              where: { id: p.id },
              data: { status: "FAILED", vnpExpiresAt: null },
            });
            if (p.membership.status === "PENDING_PAYMENT") {
              await tx.membership.update({
                where: { id: p.membershipId },
                data: { status: "CANCELLED", version: { increment: 1 } },
              });
            }
            await tx.auditLog.create({
              data: {
                actorId: memberUserId,
                action: "PAYMENT_VNPAY_EXPIRED",
                entityType: "Payment",
                entityId: p.id,
                changedFields: ["status", "vnpExpiresAt"],
                reason: "Quá hạn thanh toán VNPay",
              },
            });
            return true;
          },
          { timeout: 15000 },
        );
        if (closed) expiredCount++;
      } catch (error) {
        this.log.warn(
          `Không thể đóng đơn VNPay quá hạn (${item.id}): ${error instanceof Error ? error.message : String(error)}`,
        );
      }
    }
    return expiredCount;
  }

  private async scheduleExpiryReminderSafe(membershipId: string) {
    try {
      await this.notifications.scheduleMembershipExpiryReminders(membershipId);
    } catch (error) {
      this.log.warn(
        `Không thể lập lịch nhắc hạn gói tập (${membershipId}): ${error instanceof Error ? error.message : String(error)}`,
      );
    }
    try {
      await this.notifications.notifyPackageRegistered(membershipId);
    } catch (error) {
      this.log.warn(
        `Không thể gửi thông báo đăng ký gói tập (${membershipId}): ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }

  // ───────────────────────── PAY-03: tạo URL VNPay ─────────────────────────
  async createVNPayUrl(
    user: CurrentUser,
    id: string,
    ip?: string,
    returnTarget?: VNPayReturnTarget,
    backendBaseUrl?: string,
  ): Promise<CreateVNPayUrlResponse> {
    if (user.role !== "ADMIN" && user.role !== "MEMBER")
      throw new ForbiddenException({
        code: "ROLE_FORBIDDEN",
        message: "Tài khoản này không được tạo thanh toán gói tập.",
      });
    void this.vnpay.config; // thiếu cấu hình thì báo lỗi sớm, trước khi ghi DB
    const target = await this.db.payment.findUnique({
      where: { id },
      select: { membership: { select: { member: { select: { userId: true } } } } },
    });
    const now = new Date();
    if (target) {
      await this.expireOverdueVNPayForUser(
        target.membership.member.userId,
        id,
        now,
      );
    }
    const minutes = this.vnpay.expireMinutes;
    const returnUrl = this.vnpay.resolveReturnUrl(returnTarget, backendBaseUrl);
    const out = await this.db.$transaction(
      async (tx) => {
        const p = await lockPaymentChain(tx, id);
        if (!p) missing();
        if (user.role === "MEMBER" && p.membership.member.userId !== user.id)
          missing();
        if (p.status === "CONFIRMED" || p.status === "CANCELLED")
          conflict(
            "PAYMENT_ALREADY_PROCESSED",
            "Giao dịch đã được xử lý, không thể tạo thanh toán mới.",
          );
        const block = await evaluateGrant(
          tx,
          p.membership,
          p.membership.member.user,
          gymClock(now).day,
        );
        if (block) conflict(block.code, block.message);
        // Bấm nhiều lần khi URL còn hạn: dùng lại cùng mã tham chiếu, không sinh mã mới.
        const reuse =
          p.status === "PENDING" &&
          p.method === "VNPAY" &&
          p.vnpTxnRef &&
          p.vnpExpiresAt &&
          p.vnpExpiresAt > now;
        let txnRef: string, expiresAt: Date, createdAt: Date;
        if (reuse) {
          txnRef = p.vnpTxnRef!;
          expiresAt = p.vnpExpiresAt!;
          createdAt = new Date(expiresAt.getTime() - minutes * 60000);
        } else {
          const attempts = p.vnpAttempts + 1;
          txnRef = makeTxnRef(p.code, attempts);
          createdAt = now;
          expiresAt = new Date(now.getTime() + minutes * 60000);
          await tx.payment.update({
            where: { id: p.id },
            data: {
              status: "PENDING", // FAILED → PENDING khi thử lại
              method: "VNPAY",
              vnpTxnRef: txnRef,
              vnpAttempts: attempts,
              vnpExpiresAt: expiresAt,
            },
          });
          await tx.auditLog.create({
            data: {
              actorId: user.id,
              action: "PAYMENT_VNPAY_URL",
              entityType: "Payment",
              entityId: p.id,
              changedFields: ["status", "method", "vnpTxnRef", "vnpExpiresAt"],
            },
          });
        }
        return { p, txnRef, expiresAt, createdAt };
      },
      { timeout: 15000 },
    );
    const amount = Number(out.p.amount);
    return {
      paymentId: out.p.id,
      paymentCode: out.p.code,
      paymentUrl: this.vnpay.buildRedirectUrl({
        txnRef: out.txnRef,
        amountVnd: amount,
        orderInfo: `Thanh toan goi tap ${out.p.code}`,
        ipAddr: clientIp(ip),
        createdAt: out.createdAt,
        expiresAt: out.expiresAt,
        returnUrl,
      }),
      returnUrl,
      txnRef: out.txnRef,
      amount,
      expiresAt: out.expiresAt.toISOString(),
      mode: this.vnpay.mode,
      simulationAllowed: this.vnpay.simulationAllowed,
    };
  }

  // ─────────────────── PAY-03: IPN / webhook VNPay (công khai) ───────────────────
  private async findByTxnRef(ref: string) {
    const select = { id: true, code: true, amount: true, vnpAttempts: true, membershipId: true };
    const exact = await this.db.payment.findUnique({
      where: { vnpTxnRef: ref },
      select,
    });
    if (exact) return exact;
    // Lần thử cũ (đã bị thay bằng mã mới) vẫn phải ghi nhận được nếu tiền đã vào.
    const parsed = parseTxnRef(ref);
    if (!parsed) return null;
    const p = await this.db.payment.findUnique({
      where: { code: parsed.code },
      select,
    });
    return p &&
      parsed.attempt <= p.vnpAttempts &&
      makeTxnRef(p.code, parsed.attempt) === ref
      ? p
      : null;
  }

  async handleVNPayCallback(
    input: Record<string, unknown> | undefined,
  ): Promise<IpnResult> {
    const query = flattenVnpQuery(input);
    // SR01: chữ ký là kiểm tra đầu tiên, trước mọi truy vấn dữ liệu.
    if (!query || !this.vnpay.verifySignature(query)) {
      this.log.warn(
        `VNPay IPN bị từ chối: chữ ký không hợp lệ (txnRef=${safeLog(query?.vnp_TxnRef)})`,
      );
      return {
        httpStatus: 400,
        RspCode: "97",
        Message: "Invalid signature",
        code: "INVALID_SIGNATURE",
      };
    }
    const cb = this.vnpay.parseCallback(query);
    if (!cb)
      return {
        httpStatus: 400,
        RspCode: "99",
        Message: "Invalid request",
        code: "INVALID_REQUEST",
      };
    const found = await this.findByTxnRef(cb.txnRef);
    if (!found)
      return {
        httpStatus: 404,
        RspCode: "01",
        Message: "Order not found",
        code: "PAYMENT_NOT_FOUND",
      };
    // SR02: không tin số tiền phía cổng; đối chiếu với số tiền đã lưu trong DB.
    if (cb.amountVnd !== Number(found.amount)) {
      this.log.warn(
        `VNPay IPN lệch số tiền (txnRef=${safeLog(cb.txnRef)}, nhận ${cb.amountVnd}, cần ${Number(found.amount)})`,
      );
      return {
        httpStatus: 400,
        RspCode: "04",
        Message: "Invalid amount",
        code: "AMOUNT_MISMATCH",
      };
    }
    try {
      if (!cb.success) {
        await this.applyOnlineFailure(found.id, cb);
        return { httpStatus: 200, RspCode: "00", Message: "Confirm Success" };
      }
      const outcome = await this.applyOnlineSuccess(found.id, cb);
      if (outcome === "DUPLICATE" || outcome === "DUPLICATE_FLAGGED")
        return {
          httpStatus: 200,
          RspCode: "00",
          Message: "Order already confirmed",
          code: "ALREADY_PROCESSED",
        };
      if (outcome === "GRANTED") {
        await this.scheduleExpiryReminderSafe(found.membershipId);
      }
      // Phản hồi VNPay không chờ xuất hóa đơn (BR03/E2): lỗi hóa đơn không ảnh hưởng khoản thu.
      void this.invoices.issueForPayment(found.id);
      return { httpStatus: 200, RspCode: "00", Message: "Confirm Success" };
    } catch (error) {
      if (error instanceof NotFoundException)
        return {
          httpStatus: 404,
          RspCode: "01",
          Message: "Order not found",
          code: "PAYMENT_NOT_FOUND",
        };
      this.log.error(
        `VNPay IPN xử lý lỗi (txnRef=${safeLog(cb.txnRef)}): ${error instanceof Error ? error.message : error}`,
      );
      // 5xx để VNPay gọi lại; lần gọi sau được xử lý idempotent.
      return {
        httpStatus: 500,
        RspCode: "99",
        Message: "Unknown error",
        code: "IPN_PROCESSING_ERROR",
      };
    }
  }

  /** E3: tiền đã vào thì luôn giữ trạng thái đã thu; lỗi cấp quyền lợi chuyển sang đối soát. */
  private async applyOnlineSuccess(
    id: string,
    cb: VnpCallback,
  ): Promise<OnlineOutcome> {
    try {
      return await this.confirmOnline(id, cb, true);
    } catch (error) {
      if (error instanceof HttpException) throw error;
      this.log.error(
        `Cấp quyền lợi lỗi, chuyển sang đối soát (${id}): ${error instanceof Error ? error.message : error}`,
      );
      return this.confirmOnline(id, cb, false, "GRANT_ERROR");
    }
  }

  private confirmOnline(
    id: string,
    cb: VnpCallback,
    allowGrant: boolean,
    forcedReason?: string,
  ): Promise<OnlineOutcome> {
    return this.db.$transaction(
      async (tx): Promise<OnlineOutcome> => {
        const p = await lockPaymentChain(tx, id);
        if (!p) missing();
        const actorId = p.membership.member.userId;
        if (p.status === "CONFIRMED") {
          // BR04: cùng giao dịch gửi lại → không cấp lần hai, không tạo bản ghi trùng.
          if (p.method === "VNPAY" && p.vnpTxnRef === cb.txnRef)
            return "DUPLICATE";
          // Đã thu bằng kênh khác hoặc lần thử khác: ghi nhận khoản thu thừa để đối soát.
          if (p.reconciliationStatus !== "MISMATCHED") {
            await tx.payment.update({
              where: { id: p.id },
              data: { reconciliationStatus: "MISMATCHED" },
            });
            await tx.auditLog.create({
              data: {
                actorId,
                action: "PAYMENT_DUPLICATE_ONLINE",
                entityType: "Payment",
                entityId: p.id,
                changedFields: ["reconciliationStatus"],
                reason: `Nhận thêm khoản VNPay ${cb.txnRef} cho giao dịch đã thu bằng ${p.method}.`,
              },
            });
          }
          return "DUPLICATE_FLAGGED";
        }
        const day = gymClock(new Date()).day;
        const block: GrantBlock | null =
          p.status === "CANCELLED"
            ? {
                code: "PAYMENT_CANCELLED",
                message: "Đơn đã bị hủy trước khi nhận kết quả thanh toán.",
              }
            : await evaluateGrant(
                tx,
                p.membership,
                p.membership.member.user,
                day,
              );
        const grant = allowGrant && !block;
        // BR01: Payment CONFIRMED và Membership ACTIVE/SCHEDULED cùng một transaction.
        if (grant) await grantPaidOrder(tx, p.membership, day);
        await tx.payment.update({
          where: { id: p.id },
          data: {
            status: "CONFIRMED",
            method: "VNPAY",
            confirmedAt: new Date(),
            confirmedById: null,
            vnpTxnRef: cb.txnRef,
            vnpTransactionNo: cb.transactionNo,
            vnpExpiresAt: null,
            benefitStatus: grant ? "GRANTED" : "NEEDS_REVIEW",
            reconciliationStatus: grant ? p.reconciliationStatus : "MISMATCHED",
          },
        });
        await tx.auditLog.create({
          data: {
            actorId,
            action: grant ? "PAYMENT_VNPAY_CONFIRM" : "PAYMENT_VNPAY_REVIEW",
            entityType: "Payment",
            entityId: p.id,
            changedFields: [
              "status",
              "method",
              "benefitStatus",
              "reconciliationStatus",
              "vnpTxnRef",
            ],
            reason: grant ? null : (forcedReason ?? block?.code ?? "REVIEW"),
          },
        });
        return grant ? "GRANTED" : "REVIEW";
      },
      { timeout: 15000 },
    );
  }

  private applyOnlineFailure(id: string, cb: VnpCallback) {
    return this.db.$transaction(
      async (tx) => {
        const p = await lockPaymentChain(tx, id);
        if (!p) missing();
        // Thông báo thất bại không bao giờ hoàn tác khoản đã thu, và chỉ áp dụng cho lần thử hiện tại.
        if (
          p.status !== "PENDING" ||
          p.method !== "VNPAY" ||
          p.vnpTxnRef !== cb.txnRef
        )
          return;
        await tx.payment.update({
          where: { id: p.id },
          data: {
            status: "FAILED",
            vnpExpiresAt: null,
            vnpTransactionNo: cb.transactionNo,
          },
        });
        await tx.auditLog.create({
          data: {
            actorId: p.membership.member.userId,
            action: "PAYMENT_VNPAY_FAILED",
            entityType: "Payment",
            entityId: p.id,
            changedFields: ["status", "vnpTransactionNo"],
            reason: `vnp_ResponseCode=${cb.responseCode}`.slice(0, 100),
          },
        });
      },
      { timeout: 15000 },
    );
  }

  /** Giả lập IPN đã ký đi qua đúng đường xử lý thật; chỉ chạy ở SIMULATED, ngoài production. */
  async simulateVNPay(
    user: CurrentUser,
    id: string,
    result: "SUCCESS" | "FAILED" | "BAD_SIGNATURE",
  ): Promise<{ ipn: IpnResult; payment: PaymentDetailDto }> {
    if (!this.vnpay.simulationAllowed)
      throw new NotFoundException({
        code: "NOT_AVAILABLE",
        message: "Chức năng giả lập VNPay không khả dụng.",
      });
    const p = await this.loadAuthorized(user, id);
    if (!p.vnpTxnRef)
      conflict(
        "VNPAY_NOT_STARTED",
        "Giao dịch chưa tạo yêu cầu thanh toán VNPay.",
      );
    const query = this.vnpay.buildSimulatedCallback({
      txnRef: p.vnpTxnRef,
      amountVnd: Number(p.amount),
      success: result !== "FAILED",
      transactionNo: String(Date.now()).slice(-9),
      now: new Date(),
    });
    if (result === "BAD_SIGNATURE")
      query.vnp_SecureHash =
        (query.vnp_SecureHash[0] === "0" ? "1" : "0") +
        query.vnp_SecureHash.slice(1);
    const ipn = await this.handleVNPayCallback(query);
    return { ipn, payment: await this.dto(id) };
  }

  /**
   * Trang cầu nối công khai cho Mobile sau khi thanh toán xong trên cổng VNPay:
   * - Xác thực chữ ký & cập nhật trạng thái đơn idempotent (nếu chữ ký hợp lệ)
   * - Hiển thị kết quả cho hội viên & tự động mở lại app qua deep link fithub://payment-result
   */
  async handleVNPayMobileReturn(rawQuery: Record<string, unknown>): Promise<string> {
    const query: Record<string, string> = {};
    for (const [k, v] of Object.entries(rawQuery ?? {})) {
      if (typeof v === "string") query[k] = v;
    }

    let verified = false;
    let parsed: ReturnType<VNPayAdapter["parseCallback"]> = null;
    try {
      verified = this.vnpay.verifySignature(query);
      if (verified) {
        parsed = this.vnpay.parseCallback(query);
        await this.handleVNPayCallback(query);
      }
    } catch (error) {
      this.log.warn(
        `Xử lý mobile-return VNPay gặp lỗi: ${error instanceof Error ? error.message : String(error)}`,
      );
    }

    const esc = (s: string) =>
      s
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");

    const status = verified && parsed ? (parsed.success ? "SUCCESS" : "FAILED") : "PENDING";
    const heading =
      status === "SUCCESS"
        ? "Thanh toán VNPay thành công"
        : status === "FAILED"
          ? "Thanh toán chưa hoàn tất"
          : "Đã nhận phản hồi từ VNPay";
    const description =
      status === "SUCCESS"
        ? "Gói tập của bạn đang được kích hoạt. Bấm nút bên dưới để quay lại ứng dụng FitHub."
        : status === "FAILED"
          ? "Giao dịch đã bị hủy hoặc chưa thành công. Bạn có thể quay lại ứng dụng FitHub để thử lại."
          : "Vui lòng quay lại ứng dụng FitHub để kiểm tra trạng thái mới nhất của giao dịch.";
    const accent =
      status === "SUCCESS" ? "#B6F023" : status === "FAILED" ? "#F87171" : "#FACC15";

    const safeParams = new URLSearchParams();
    for (const key of [
      "vnp_ResponseCode",
      "vnp_TxnRef",
      "vnp_TransactionStatus",
      "vnp_Amount",
    ]) {
      if (query[key]) safeParams.set(key, query[key]);
    }
    const qs = safeParams.toString();
    const deepLink = qs ? `fithub://payment-result?${qs}` : "fithub://payment-result";
    const infoRows =
      verified && parsed
        ? `<div class="meta"><div><span>Mã tham chiếu</span><strong>${esc(parsed.txnRef)}</strong></div><div><span>Số tiền</span><strong>${esc(parsed.amountVnd.toLocaleString("vi-VN"))} đ</strong></div></div>`
        : "";

    return `<!doctype html>
<html lang="vi">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>${esc(heading)} — FitHub</title>
  <style>
    body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;padding:24px;background:#141416;color:#f4f4f5;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif}
    .card{width:100%;max-width:420px;background:#1e1e22;border:1px solid #2e2e34;border-radius:16px;padding:24px;box-sizing:border-box}
    .badge{display:inline-block;padding:4px 10px;border-radius:999px;font-size:12px;font-weight:700;background:rgba(255,255,255,.08);color:${accent};margin-bottom:12px}
    h1{margin:0 0 8px;font-size:22px;line-height:1.3}
    p{margin:0 0 18px;color:#a1a1aa;font-size:14px;line-height:1.5}
    .meta{background:#141416;border-radius:12px;padding:12px 14px;margin-bottom:18px;font-size:13px}
    .meta div{display:flex;justify-content:space-between;gap:12px;padding:4px 0}
    .meta span{color:#a1a1aa}
    .btn{display:block;width:100%;box-sizing:border-box;text-align:center;padding:14px 16px;border-radius:12px;background:#b6f023;color:#141416;font-weight:700;font-size:15px;text-decoration:none}
    .hint{margin-top:14px;margin-bottom:0;font-size:12px;text-align:center;color:#71717a}
  </style>
</head>
<body>
  <main class="card">
    <span class="badge">FitHub · VNPay</span>
    <h1>${esc(heading)}</h1>
    <p>${esc(description)}</p>
    ${infoRows}
    <a class="btn" href="${esc(deepLink)}">Quay lại ứng dụng FitHub</a>
    <p class="hint">Nếu ứng dụng chưa tự mở, hãy bấm nút trên hoặc chuyển về lại app FitHub.</p>
  </main>
  <script>
    setTimeout(function () { window.location.href = ${JSON.stringify(deepLink)}; }, 250);
  </script>
</body>
</html>`;
  }

  // ───────────────────────── PAY-04: hóa đơn ─────────────────────────
  async getInvoice(user: CurrentUser, id: string): Promise<InvoiceDto> {
    const p = await this.loadAuthorized(user, id);
    if (!p.invoice)
      throw new NotFoundException({
        code: "INVOICE_NOT_FOUND",
        message: "Chưa có hóa đơn cho giao dịch này.",
      });
    return toInvoiceDto(p.invoice, p);
  }

  async retryInvoice(user: CurrentUser, id: string): Promise<PaymentDetailDto> {
    this.requireAdmin(user);
    const p = await this.load(id);
    if (p.status !== "CONFIRMED")
      conflict(
        "PAYMENT_NOT_CONFIRMED",
        "Chỉ phát hành hóa đơn cho khoản thu đã xác nhận.",
      );
    if (p.invoice?.status === "ISSUED") return toPaymentDto(p);
    await this.invoices.issueForPayment(id);
    await this.db.auditLog.create({
      data: {
        actorId: user.id,
        action: "INVOICE_RETRY",
        entityType: "Payment",
        entityId: id,
        changedFields: ["invoice"],
      },
    });
    return this.dto(id);
  }

  // ───────────────────────── PAY-05: đối soát ─────────────────────────
  async reconcile(
    user: CurrentUser,
    id: string,
    body: ReconcilePaymentRequest,
  ): Promise<PaymentDetailDto> {
    this.requireAdmin(user);
    const note = (body.note ?? "").trim();
    if (body.action === "DISMISS" && note.length < 3)
      throw new BadRequestException({
        code: "VALIDATION_ERROR",
        message: "Vui lòng nhập ghi chú xử lý.",
        fieldErrors: { note: "Cần ít nhất 3 ký tự." },
      });
    await this.db.$transaction(
      async (tx) => {
        const p = await lockPaymentChain(tx, id);
        if (!p) missing();
        if (
          p.status !== "CONFIRMED" ||
          (p.benefitStatus !== "NEEDS_REVIEW" &&
            p.reconciliationStatus !== "MISMATCHED")
        )
          conflict(
            "NOTHING_TO_RECONCILE",
            "Giao dịch này không có mục cần đối soát.",
          );
        const day = gymClock(new Date()).day;
        let benefit = p.benefitStatus;
        if (body.action === "GRANT") {
          if (p.benefitStatus !== "NEEDS_REVIEW")
            conflict(
              "NO_BENEFIT_TO_GRANT",
              "Giao dịch đã được cấp quyền lợi, không cần cấp bổ sung.",
            );
          const block = await evaluateGrant(
            tx,
            p.membership,
            p.membership.member.user,
            day,
          );
          if (block) conflict(block.code, block.message);
          await grantPaidOrder(tx, p.membership, day);
          benefit = "GRANTED";
        } else if (p.benefitStatus === "NEEDS_REVIEW") {
          // Đã xử lý ngoài hệ thống (ví dụ hoàn tiền): không cấp, đóng đăng ký chờ.
          benefit = "NONE";
          if (p.membership.status === "PENDING_PAYMENT")
            await tx.membership.update({
              where: { id: p.membershipId },
              data: { status: "CANCELLED", version: { increment: 1 } },
            });
        }
        await tx.payment.update({
          where: { id },
          data: { benefitStatus: benefit, reconciliationStatus: "RECONCILED" },
        });
        await tx.auditLog.create({
          data: {
            actorId: user.id,
            action: "PAYMENT_RECONCILE",
            entityType: "Payment",
            entityId: id,
            changedFields: ["benefitStatus", "reconciliationStatus"],
            reason: `${body.action}${note ? `: ${note}` : ""}`.slice(0, 1000),
          },
        });
      },
      { timeout: 15000 },
    );
    if (body.action === "GRANT") {
      const updated = await this.load(id);
      await this.scheduleExpiryReminderSafe(updated.membershipId);
    }
    await this.invoices.issueForPayment(id); // idempotent, không ném lỗi
    return this.dto(id);
  }

  // ───────────────────────── Mobile: khoản của tôi ─────────────────────────
  async getMine(user: CurrentUser, id: string): Promise<MyPaymentDto> {
    if (user.role !== "MEMBER")
      throw new ForbiddenException({
        code: "ROLE_FORBIDDEN",
        message: "Chỉ hội viên xem đơn của mình.",
      });
    await this.expireOverdueVNPayForUser(user.id);
    return toMyPaymentDto(await this.loadAuthorized(user, id));
  }

  async cancelMine(user: CurrentUser, id: string): Promise<MyPaymentDto> {
    if (user.role !== "MEMBER")
      throw new ForbiddenException({
        code: "ROLE_FORBIDDEN",
        message: "Chỉ hội viên hủy đơn của mình.",
      });
    await this.db.$transaction(
      async (tx) => {
        const p = await lockPaymentChain(tx, id);
        if (!p || p.membership.member.userId !== user.id) missing();
        if (p.status === "CANCELLED") return;
        if (
          p.status === "CONFIRMED" ||
          p.membership.status !== "PENDING_PAYMENT"
        )
          conflict(
            "PAYMENT_ALREADY_PROCESSED",
            "Đơn đã được xử lý, không thể hủy tại đây.",
          );
        if (
          p.method === "VNPAY" &&
          p.vnpExpiresAt &&
          p.vnpExpiresAt > new Date() &&
          p.status === "PENDING"
        )
          conflict(
            "ONLINE_PAYMENT_IN_PROGRESS",
            "Yêu cầu VNPay còn hiệu lực. Vui lòng chờ kết quả hoặc hết hạn trước khi hủy.",
          );
        await tx.payment.update({
          where: { id },
          data: { status: "CANCELLED" },
        });
        await tx.membership.update({
          where: { id: p.membershipId },
          data: { status: "CANCELLED", version: { increment: 1 } },
        });
        await tx.auditLog.create({
          data: {
            actorId: user.id,
            action: "MEMBER_CANCEL_PENDING_ORDER",
            entityType: "Payment",
            entityId: id,
            changedFields: ["status", "membership.status"],
          },
        });
      },
      { timeout: 15000 },
    );
    return this.getMine(user, id);
  }

  async myPayments(user: CurrentUser): Promise<MyPaymentDto[]> {
    if (user.role !== "MEMBER")
      throw new ForbiddenException({
        code: "ROLE_FORBIDDEN",
        message: "Chỉ hội viên xem được khoản thanh toán của mình.",
      });
    await this.expireOverdueVNPayForUser(user.id);
    const rows = await this.db.payment.findMany({
      where: { membership: { member: { userId: user.id } } },
      include: includePayment,
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: 20,
    });
    return rows.map(toMyPaymentDto);
  }
}
