import { Body, Controller, Inject, Post, UseGuards } from "@nestjs/common";
import { Throttle, ThrottlerGuard } from "@nestjs/throttler";
import { RegisterDto } from "./dto/register.dto";
import { RegistrationService } from "./registration.service";
@Controller("api/auth")
@UseGuards(ThrottlerGuard)
@Throttle({ default: { limit: 20, ttl: 60000 } })
export class RegistrationController {
  constructor(
    @Inject(RegistrationService)
    private readonly registration: RegistrationService,
  ) {}
  @Post("register") register(@Body() input: RegisterDto) {
    return this.registration.register(input);
  }
}
