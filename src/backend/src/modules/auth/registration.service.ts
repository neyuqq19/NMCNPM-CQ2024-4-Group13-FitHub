import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
} from "@nestjs/common";
import type { Prisma } from "@prisma/client";
import {
  EMAIL_REGEX,
  normalizeVnPhone,
  type RegisterResponse,
  STRONG_PASSWORD_REGEX,
  VN_PHONE_REGEX,
} from "@fithub/contracts";
import { PrismaService } from "../../database/prisma.service";
import { hashPassword } from "./password";
import { RegisterDto } from "./dto/register.dto";
import { transactionWithStartRetry } from "../../database/transaction";
function bad(code: string, message: string) {
  return new BadRequestException({ code, message });
}
@Injectable()
export class RegistrationService {
  constructor(@Inject(PrismaService) private readonly db: PrismaService) {}
  private async createMemberProfileIfMissing(
    tx: Prisma.TransactionClient,
    userId: string,
  ) {
    const profile = await tx.memberProfile.findUnique({ where: { userId } });
    if (profile) return profile;
    const [seq] = await tx.$queryRaw<
      { value: bigint }[]
    >`SELECT nextval('fithub_member_code_seq') AS value`;
    return tx.memberProfile.create({
      data: {
        userId,
        memberCode: `HV${String(seq.value).padStart(6, "0")}`,
      },
    });
  }

  async register(input: RegisterDto): Promise<RegisterResponse> {
    const displayName =
      typeof input.displayName === "string" ? input.displayName.trim() : "";
    if (!displayName || displayName.length > 200)
      throw bad("NAME_REQUIRED", "Vui lòng nhập họ tên.");

    const phone =
      typeof input.phone === "string" ? normalizeVnPhone(input.phone) : "";
    if (!VN_PHONE_REGEX.test(phone))
      throw bad(
        "INVALID_PHONE",
        "Số điện thoại phải gồm 10 chữ số hợp lệ (bắt đầu bằng 03, 05, 07, 08, 09).",
      );

    const rawEmail =
      typeof input.email === "string" ? input.email.trim().toLowerCase() : "";
    const email = rawEmail ? rawEmail : null;
    if (email && (email.length > 254 || !EMAIL_REGEX.test(email)))
      throw bad("INVALID_EMAIL", "Địa chỉ email không hợp lệ.");

    if (
      typeof input.password !== "string" ||
      !STRONG_PASSWORD_REGEX.test(input.password)
    )
      throw bad(
        "WEAK_PASSWORD",
        "Mật khẩu cần ít nhất 8 ký tự, gồm chữ hoa, chữ thường, số và ký tự đặc biệt.",
      );
    if (input.password !== input.confirmPassword)
      throw bad("PASSWORD_MISMATCH", "Mật khẩu nhập lại không khớp.");

    const passwordHash = await hashPassword(input.password);
    const lockKeys = [
      `phone:${phone}`,
      ...(email ? [`email:${email}`] : []),
    ].sort();

    const created = await transactionWithStartRetry(this.db,
      async (tx) => {
        for (const key of lockKeys) {
          await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${key}, 0))`;
        }
        const existingPhone = await tx.user.findUnique({
          where: { phone },
        });
        if (existingPhone) {
          throw new ConflictException({
            code: "PHONE_ALREADY_REGISTERED",
            message:
              "Số điện thoại đã được đăng ký. Hãy đăng nhập hoặc liên hệ lễ tân.",
          });
        }
        if (email) {
          const existingEmail = await tx.user.findUnique({
            where: { email },
          });
          if (existingEmail) {
            throw new ConflictException({
              code: "EMAIL_ALREADY_REGISTERED",
              message:
                "Email đã được sử dụng cho tài khoản khác. Hãy đăng nhập hoặc bỏ trống email.",
            });
          }
        }
        const now = new Date();
        const user = await tx.user.create({
          data: {
            phone,
            email,
            displayName,
            passwordHash,
            role: "MEMBER",
            status: "ACTIVE",
            verifiedAt: now,
          },
        });
        await this.createMemberProfileIfMissing(tx, user.id);
        return user;
      },
      { timeout: 15000 },
    );

    return {
      registered: true,
      phone: created.phone!,
      email: created.email,
      displayName: created.displayName,
      message: "Đăng ký tài khoản thành công. Bạn có thể đăng nhập.",
    };
  }
}
