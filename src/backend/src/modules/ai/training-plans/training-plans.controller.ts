import {
  Body,
  Controller,
  Get,
  Header,
  Headers,
  Inject,
  Param,
  Post,
} from "@nestjs/common";
import { TrainingPlansService } from "./training-plans.service";

// UC18 — Kế hoạch tập luyện cá nhân hóa bằng AI (MEMBER-only).
@Controller("api/ai/training-plans")
export class TrainingPlansController {
  constructor(
    @Inject(TrainingPlansService)
    private readonly service: TrainingPlansService,
  ) {}

  @Post("preview")
  preview(@Body() body: unknown, @Headers("authorization") header?: string) {
    return this.service.preview(header, body);
  }

  @Post(":draftId/apply")
  apply(
    @Param("draftId") draftId: string,
    @Body() body: unknown,
    @Headers("authorization") header?: string,
  ) {
    return this.service.apply(header, draftId, body);
  }

  @Get("my/current")
  @Header("Cache-Control", "no-store")
  getMyCurrent(@Headers("authorization") header?: string) {
    return this.service.getMyCurrent(header);
  }
}
