import { Controller, Get, Header, Headers, Inject, Query } from "@nestjs/common";
import { ProgressService } from "./progress.service";

// UC14 — Tiến độ, PR và phục hồi (MEMBER-only).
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
}
