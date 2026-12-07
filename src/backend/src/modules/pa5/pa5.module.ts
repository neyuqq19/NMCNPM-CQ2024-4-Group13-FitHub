import {
  Body,
  Controller,
  Get,
  Header,
  Headers,
  HttpCode,
  Inject,
  Module,
  Param,
  Post,
  Query,
  Req,
  Res,
  ValidationPipe,
  UsePipes,
} from "@nestjs/common";
import type { Request, Response } from "express";
import { DatabaseModule } from "../../database/database.module";
import { AuthModule } from "../auth/auth.module";
import { AuthService } from "../auth/auth.service";
import { CommissionsService } from "./commissions.service";
import { CompletionService } from "./completion.service";
import { IncidentsService } from "./incidents.service";
import { ReportsService } from "./reports.service";
import {
  ConfirmCompletionDto,
  RejectIncidentDto,
  CreateReporterIncidentDto,
  SupplementIncidentDto,
} from "./pa5.dto";
import { IncidentNoticesService } from "./incident-notices.service";
import { NotificationsModule } from "../notifications/notifications.module";

// Identity/role/commission are derived on the server, never from request fields.
@UsePipes(
  new ValidationPipe({
    transform: true,
    whitelist: true,
    forbidNonWhitelisted: true,
  }),
)
@Controller("api")
export class Pa5Controller {
  constructor(
    @Inject(AuthService) private readonly auth: AuthService,
    @Inject(CompletionService) private readonly completion: CompletionService,
    @Inject(IncidentsService) private readonly incidents: IncidentsService,
    @Inject(IncidentNoticesService)
    private readonly notices: IncidentNoticesService,
    @Inject(ReportsService) private readonly reports: ReportsService,
    @Inject(CommissionsService) private readonly commissions: CommissionsService,
  ) {}
  @Post("appointments/:id/completion-qr")
  @Header("Cache-Control", "no-store")
  async issue(@Headers("authorization") h: string, @Param("id") id: string) {
    return this.completion.issue(await this.auth.validateSession(h), id);
  }
  @Post("appointments/:id/confirm-completion")
  @HttpCode(200)
  async confirm(
    @Headers("authorization") h: string,
    @Param("id") id: string,
    @Body() body: ConfirmCompletionDto,
  ) {
    return this.completion.confirm(
      await this.auth.validateSession(h),
      id,
      body,
    );
  }
  @Get("incidents/equipment-lookup")
  @Header("Cache-Control", "no-store")
  async lookup(
    @Headers("authorization") h: string,
    @Query() q: Record<string, unknown>,
  ) {
    return this.incidents.lookup(await this.auth.validateSession(h), q);
  }
  @Post("incidents/uploads")
  async upload(@Headers("authorization") h: string, @Req() req: Request) {
    return this.incidents.upload(await this.auth.validateSession(h), req);
  }
  @Get("incidents/uploads/:id/content")
  async image(
    @Headers("authorization") h: string,
    @Param("id") id: string,
    @Res() response: Response,
  ) {
    const image = await this.incidents.image(
      await this.auth.validateSession(h),
      id,
    );
    response.setHeader("Cache-Control", "no-store");
    response.setHeader("X-Content-Type-Options", "nosniff");
    response.setHeader("Content-Disposition", "attachment");
    response.type(image.mimeType).send(Buffer.from(image.content));
  }
  @Get("incidents/notifications")
  @Header("Cache-Control", "no-store")
  async notifications(
    @Headers("authorization") h: string,
    @Query() q: Record<string, unknown>,
  ) {
    return this.notices.list(await this.auth.validateSession(h), q);
  }
  @Post("incidents/notifications/dispatch")
  @HttpCode(200)
  async dispatch(@Headers("authorization") h: string) {
    return this.notices.dispatchByAdmin(await this.auth.validateSession(h));
  }
  @Post("incidents")
  async create(
    @Headers("authorization") h: string,
    @Body() body: CreateReporterIncidentDto,
  ) {
    return this.incidents.create(await this.auth.validateSession(h), body);
  }
  @Get("incidents")
  @Header("Cache-Control", "no-store")
  async list(
    @Headers("authorization") h: string,
    @Query() q: Record<string, unknown>,
  ) {
    return this.incidents.list(await this.auth.validateSession(h), q);
  }
  @Get("incidents/:id")
  @Header("Cache-Control", "no-store")
  async detail(@Headers("authorization") h: string, @Param("id") id: string) {
    return this.incidents.detail(await this.auth.validateSession(h), id);
  }
  @Post("incidents/:id/supplements")
  @HttpCode(200)
  async supplement(
    @Headers("authorization") h: string,
    @Param("id") id: string,
    @Body() body: SupplementIncidentDto,
  ) {
    return this.incidents.supplement(
      await this.auth.validateSession(h),
      id,
      body,
    );
  }
  @Get("commissions/my")
  @Header("Cache-Control", "no-store")
  async myCommissions(@Headers("authorization") h: string, @Query() q: Record<string, unknown>) {
    return this.commissions.list(await this.auth.validateSession(h), q, true);
  }
  @Get("commissions")
  @Header("Cache-Control", "no-store")
  async allCommissions(@Headers("authorization") h: string, @Query() q: Record<string, unknown>) {
    return this.commissions.list(await this.auth.validateSession(h), q, false);
  }
  @Post("incidents/:id/reject")
  @HttpCode(200)
  async reject(@Headers("authorization") h: string, @Param("id") id: string, @Body() body: RejectIncidentDto) {
    return this.incidents.reject(await this.auth.validateSession(h), id, body);
  }
  @Get("reports/operations")
  @Header("Cache-Control", "no-store")
  async operations(
    @Headers("authorization") h: string,
    @Query() q: Record<string, unknown>,
  ) {
    return this.reports.operations(await this.auth.validateSession(h), q);
  }
}

@Module({
  imports: [DatabaseModule, AuthModule, NotificationsModule],
  controllers: [Pa5Controller],
  providers: [
    CompletionService,
    CommissionsService,
    IncidentsService,
    IncidentNoticesService,
    ReportsService,
  ],
})
export class Pa5Module {}
