import { Transform } from "class-transformer";
import {
  IsEmail,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
  MinLength,
} from "class-validator";
import {
  normalizeVnPhone,
  STRONG_PASSWORD_REGEX,
  VN_PHONE_REGEX,
} from "@fithub/contracts";

export class RegisterDto {
  @Transform(({ value }) => (typeof value === "string" ? value.trim() : value))
  @IsString({ message: "Vui lòng nhập họ tên." })
  @MinLength(1, { message: "Vui lòng nhập họ tên." })
  @MaxLength(200, { message: "Họ tên tối đa 200 ký tự." })
  displayName!: string;

  @Transform(({ value }) =>
    typeof value === "string" ? normalizeVnPhone(value) : value,
  )
  @IsString({ message: "Vui lòng nhập số điện thoại." })
  @Matches(VN_PHONE_REGEX, {
    message:
      "Số điện thoại phải gồm 10 chữ số hợp lệ (bắt đầu bằng 03, 05, 07, 08, 09).",
  })
  phone!: string;

  @Transform(({ value }) => {
    if (typeof value !== "string") return undefined;
    const clean = value.trim().toLowerCase();
    return clean === "" ? undefined : clean;
  })
  @IsOptional()
  @IsEmail({}, { message: "Địa chỉ email không hợp lệ." })
  @MaxLength(254)
  email?: string;

  @IsString()
  @MinLength(8, { message: "Mật khẩu cần ít nhất 8 ký tự." })
  @MaxLength(128)
  @Matches(STRONG_PASSWORD_REGEX, {
    message:
      "Mật khẩu cần ít nhất 8 ký tự, gồm chữ hoa, chữ thường, số và ký tự đặc biệt.",
  })
  password!: string;

  @IsString({ message: "Vui lòng nhập lại mật khẩu." })
  @MaxLength(128)
  confirmPassword!: string;
}

export class ResendOtpDto {
  @IsUUID() verificationId!: string;
}

export class VerifyEmailDto extends ResendOtpDto {
  @IsString() @Matches(/^\d{6}$/) code!: string;
  // Counter-created accounts only set their password after proof of email ownership.
  @IsOptional()
  @IsString()
  @MinLength(8)
  @MaxLength(128)
  @Matches(STRONG_PASSWORD_REGEX)
  password?: string;
  @IsOptional() @IsString() @MaxLength(128) confirmPassword?: string;
}
