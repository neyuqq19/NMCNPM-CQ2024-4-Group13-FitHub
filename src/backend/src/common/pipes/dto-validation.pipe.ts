import {
  BadRequestException,
  ValidationError,
  ValidationPipe,
} from "@nestjs/common";

function collectFieldErrors(
  errors: ValidationError[],
  prefix = "",
  fieldErrors: Record<string, string> = {},
  messages: string[] = [],
) {
  for (const err of errors) {
    const path = prefix ? `${prefix}.${err.property}` : err.property;
    if (err.constraints) {
      const list = Object.values(err.constraints);
      if (list.length > 0) {
        fieldErrors[path] = list.join("; ");
        messages.push(...list);
      }
    }
    if (err.children && err.children.length > 0) {
      collectFieldErrors(err.children, path, fieldErrors, messages);
    }
  }
  return { fieldErrors, messages };
}

/**
 * Creates a ValidationPipe with an explicit expectedType (safe under tsx/esbuild)
 * that formats validation failures as VALIDATION_ERROR with fieldErrors.
 */
export function createDtoValidationPipe(
  expectedType: new () => object,
  opts?: { forbidNonWhitelisted?: boolean },
): ValidationPipe {
  return new ValidationPipe({
    expectedType,
    whitelist: true,
    transform: true,
    ...(opts?.forbidNonWhitelisted ? { forbidNonWhitelisted: true } : {}),
    exceptionFactory: (errors: ValidationError[]) => {
      const { fieldErrors, messages } = collectFieldErrors(errors);
      return new BadRequestException({
        code: "VALIDATION_ERROR",
        message: messages.join("; ") || "Dữ liệu đầu vào không hợp lệ.",
        fieldErrors,
      });
    },
  });
}
