import "dotenv/config";
import "reflect-metadata";
import { NestFactory } from "@nestjs/core";
import { ValidationPipe } from "@nestjs/common";
import { AppModule } from "../src/app.module";
import { CheckInsService } from "../src/modules/check-ins/check-ins.service";
import { AllExceptionsFilter } from "../src/common/filters/http-exception.filter";
const target = new URL(
  process.env.DATABASE_URL || "postgresql://invalid/invalid",
);
const directTarget = new URL(process.env.DIRECT_URL || target.toString());
if (
  !["localhost", "127.0.0.1"].includes(target.hostname) ||
  target.pathname !== "/fithub_test" ||
  !["localhost", "127.0.0.1"].includes(directTarget.hostname) ||
  directTarget.pathname !== "/fithub_test"
)
  throw Error("Test-only server requires isolated fithub_test.");
process.env.AI_PROVIDER_MODE = process.env.AI_PROVIDER_MODE || "FAKE";
async function start() {
  const app = await NestFactory.create(AppModule, { logger: false });
  const day = new Date(Date.now() + 7 * 3600_000).toISOString().slice(0, 10);
  const offset = Date.parse(`${day}T03:00:00Z`) - Date.now();
  app.get(CheckInsService).now = () => new Date(Date.now() + offset);
  app.enableCors();
  app.useGlobalPipes(new ValidationPipe({ transform: true, whitelist: true }));
  app.useGlobalFilters(new AllExceptionsFilter());
  await app.listen(3102, "127.0.0.1");
}
void start();
