import {
  Body,
  Controller,
  Get,
  Header,
  Headers,
  HttpCode,
  Inject,
  Param,
  Patch,
  Post,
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

  @Post()
  create(
    @Body() body: unknown,
    @Headers("authorization") header?: string,
  ) {
    return this.service.create(header, body);
  }

  @Patch(":id")
  update(
    @Param("id") id: string,
    @Body() body: unknown,
    @Headers("authorization") header?: string,
  ) {
    return this.service.update(header, id, body);
  }

  @Post(":id/archive")
  @HttpCode(200)
  archive(
    @Param("id") id: string,
    @Headers("authorization") header?: string,
  ) {
    return this.service.archive(header, id);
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
