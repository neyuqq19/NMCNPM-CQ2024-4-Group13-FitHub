import { Body, Controller, Get, Header, Headers, Inject, Put, Query } from "@nestjs/common";
import { ProgressService } from "./progress.service";

// UC14 — Tiến độ, PR, phục hồi & chỉ số cơ thể (MEMBER-only).
@Controller("api/progress")
export class ProgressController {
  constructor(
    @Inject(ProgressService) private readonly service: ProgressService,
  ) {}

  @Get("my")
  @Header("Cache-Control", "no-store")
  getMyProgress(
    @Headers("authorization") header?: string,
    @Query() query: Record<string, string> = {},
  ) {
    return this.service.getMyProgress(header, query);
  }

  @Put("my/body-metrics")
  updateMyBodyMetrics(
    @Headers("authorization") header?: string,
    @Body() body?: unknown,
  ) {
    return this.service.updateMyBodyMetrics(header, body);
  }
}
