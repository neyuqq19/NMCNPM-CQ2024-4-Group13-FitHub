import "reflect-metadata";
import { NestFactory } from "@nestjs/core";
import { ValidationPipe } from "@nestjs/common";
import { AppModule } from "../src/app.module";
import { AllExceptionsFilter } from "../src/common/filters/http-exception.filter";
import { CheckInsService } from "../src/modules/check-ins/check-ins.service";
import { CompletionService } from "../src/modules/pa5/completion.service";
import { PtBookingsService } from "../src/modules/pt-bookings/pt-bookings.service";
import { WorkingSlotsService } from "../src/modules/trainers/working-slots.service";
import { ReportsService } from "../src/modules/pa5/reports.service";
import { assertLocalFixtureDatabase } from "../prisma/demo-fixture-common";
assertLocalFixtureDatabase(process.env);
if (new URL(process.env.DATABASE_URL!).pathname !== "/fithub_test" || !process.env.DEMO_UI_CLOCK)
  throw Error("Demo UI server requires test database and explicit test clock");
async function main() {
  const offset = Date.parse(process.env.DEMO_UI_CLOCK!) - Date.now();
  if (!Number.isFinite(offset)) throw Error("Invalid demo test clock");
  const app = await NestFactory.create(AppModule, { logger: false });
  app.enableCors(); app.useGlobalPipes(new ValidationPipe({ transform: true, whitelist: true }));
  app.useGlobalFilters(new AllExceptionsFilter());
  for (const service of [CheckInsService,CompletionService,PtBookingsService,WorkingSlotsService,ReportsService] as const)
    (app.get(service) as { now: () => Date }).now = () => new Date(Date.now() + offset);
  await app.listen(3103,"127.0.0.1");
}
void main();
