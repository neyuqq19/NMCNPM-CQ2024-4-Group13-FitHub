import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Headers,
  HttpCode,
  Inject,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Req,
  ValidationPipe,
} from "@nestjs/common";
import { IsIn, IsOptional, IsString, MaxLength } from "class-validator";
import { AuthService } from "../auth/auth.service";
import { PaymentsService } from "./payments.service";

class ReconcileDto {
  @IsIn(["GRANT", "DISMISS"]) action!: "GRANT" | "DISMISS";
  @IsOptional() @IsString() @MaxLength(500) note?: string;
}
class SimulateDto {
  @IsIn(["SUCCESS", "FAILED", "BAD_SIGNATURE"])
  result!: "SUCCESS" | "FAILED" | "BAD_SIGNATURE";
}
const pipe = (type: new () => object) =>
  new ValidationPipe({ expectedType: type, whitelist: true, transform: true });

function backendOrigin(req: {
  protocol?: string;
  headers?: Record<string, string | string[] | undefined>;
}): string | undefined {
  const firstHeader = (name: string) => {
    const v = req.headers?.[name];
    const raw = Array.isArray(v) ? v[0] : v;
    return raw?.split(",")[0]?.trim();
  };
  const host = firstHeader("x-forwarded-host") || firstHeader("host");
  if (!host || !/^[a-zA-Z0-9.:-]+$/.test(host)) return undefined;
  const proto = firstHeader("x-forwarded-proto") || req.protocol || "http";
  if (proto !== "http" && proto !== "https") return undefined;
  return `${proto}://${host}`;
}

/**
 * UC15 — các endpoint mới của thanh toán. GET /api/payments, GET /api/payments/:id,
 * POST /api/payments/:id/confirm và /cancel nằm ở SalesController (đã có từ UC05).
 */
@Controller("api")
export class PaymentsController {
  constructor(
    @Inject(AuthService) private readonly auth: AuthService,
    @Inject(PaymentsService) private readonly payments: PaymentsService,
  ) {}

  /** MEMBER (chủ đơn) hoặc ADMIN tạo URL thanh toán VNPay. */
  @Post("payments/:id/vnpay-url")
  @HttpCode(200)
  async vnpayUrl(
    @Param("id", new ParseUUIDPipe()) id: string,
    @Req()
    req: {
      ip?: string;
      protocol?: string;
      headers?: Record<string, string | string[] | undefined>;
    },
    @Query("returnTarget") queryReturnTarget?: string,
    @Body() body?: { returnTarget?: string },
    @Headers("authorization") h?: string,
  ) {
    const rawTarget = queryReturnTarget ?? body?.returnTarget;
    let returnTarget: "WEB" | "MOBILE" | undefined;
    if (rawTarget !== undefined && rawTarget !== "") {
      if (rawTarget !== "WEB" && rawTarget !== "MOBILE") {
        throw new BadRequestException({
          code: "VALIDATION_ERROR",
          message: "returnTarget chỉ nhận WEB hoặc MOBILE.",
          fieldErrors: { returnTarget: "Giá trị không hợp lệ." },
        });
      }
      returnTarget = rawTarget;
    }
    const user = await this.auth.validateSession(h);
    return this.payments.createVNPayUrl(
      user,
      id,
      req.ip,
      returnTarget,
      backendOrigin(req),
    );
  }

  /** Chỉ SIMULATED + ngoài production: giả lập IPN đã ký đi qua đúng đường xử lý thật. */
  @Post("payments/:id/vnpay-simulate")
  @HttpCode(200)
  async vnpaySimulate(
    @Param("id", new ParseUUIDPipe()) id: string,
    @Body(pipe(SimulateDto)) body: SimulateDto,
    @Headers("authorization") h?: string,
  ) {
    const user = await this.auth.validateSession(h);
    return this.payments.simulateVNPay(user, id, body.result);
  }

  @Get("payments/:id/invoice")
  async invoice(
    @Param("id", new ParseUUIDPipe()) id: string,
    @Headers("authorization") h?: string,
  ) {
    const user = await this.auth.validateSession(h);
    return this.payments.getInvoice(user, id);
  }

  @Post("payments/:id/retry-invoice")
  @HttpCode(200)
  async retryInvoice(
    @Param("id", new ParseUUIDPipe()) id: string,
    @Headers("authorization") h?: string,
  ) {
    const user = await this.auth.validateSession(h);
    return this.payments.retryInvoice(user, id);
  }

  @Post("payments/:id/reconcile")
  @HttpCode(200)
  async reconcile(
    @Param("id", new ParseUUIDPipe()) id: string,
    @Body(pipe(ReconcileDto)) body: ReconcileDto,
    @Headers("authorization") h?: string,
  ) {
    const user = await this.auth.validateSession(h);
    return this.payments.reconcile(user, id, body);
  }

  /** Khoản thanh toán của chính hội viên (không dùng /payments/my vì trùng /payments/:id). */
  @Get("my/payments")
  async mine(@Headers("authorization") h?: string) {
    const user = await this.auth.validateSession(h);
    return this.payments.myPayments(user);
  }

  @Get("my/payments/:id")
  async myPayment(
    @Headers("authorization") h: string,
    @Param("id", new ParseUUIDPipe()) id: string,
  ) {
    return this.payments.getMine(await this.auth.validateSession(h), id);
  }

  @Post("my/payments/:id/cancel")
  @HttpCode(200)
  async cancelMine(
    @Headers("authorization") h: string,
    @Param("id", new ParseUUIDPipe()) id: string,
  ) {
    return this.payments.cancelMine(await this.auth.validateSession(h), id);
  }
}
