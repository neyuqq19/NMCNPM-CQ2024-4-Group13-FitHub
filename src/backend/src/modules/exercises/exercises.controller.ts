import {
  Controller,
  Get,
  Header,
  Headers,
  Inject,
  Param,
  Query,
} from "@nestjs/common";
import { ExercisesService } from "./exercises.service";

// UC12 — Thư viện bài tập chuẩn hóa.
@Controller("api/exercises")
export class ExercisesController {
  constructor(
    @Inject(ExercisesService) private readonly service: ExercisesService,
  ) {}

  @Get("filters")
  @Header("Cache-Control", "no-store")
  getFilters(@Headers("authorization") header?: string) {
    return this.service.getFilterOptions(header);
  }

  @Get()
  @Header("Cache-Control", "no-store")
  list(
    @Headers("authorization") header?: string,
    @Query() query: Record<string, string> = {},
  ) {
    return this.service.list(header, query);
  }

  @Get(":id/history")
  @Header("Cache-Control", "no-store")
  getMyHistory(
    @Param("id") id: string,
    @Headers("authorization") header?: string,
  ) {
    return this.service.getMyHistory(header, id);
  }

  @Get(":id")
  @Header("Cache-Control", "no-store")
  getDetail(
    @Param("id") id: string,
    @Headers("authorization") header?: string,
  ) {
    return this.service.getDetail(header, id);
  }
}
