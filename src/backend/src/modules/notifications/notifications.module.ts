import { createPushAdapter } from "./push.factory";
import { Module } from "@nestjs/common";
import { DatabaseModule } from "../../database/database.module";
import { AuthModule } from "../auth/auth.module";
import { APPOINTMENT_SOURCE, DatabaseAppointmentSource } from "./appointment-source";
import { NotificationsController } from "./notifications.controller";
import { NotificationsService } from "./notifications.service";
import { PUSH_ADAPTER } from "./push.adapter";
import { ReminderScheduler } from "./reminder.scheduler";

// UC05 (membership) and UC08 (PT booking) import this module and call the schedule* methods.
@Module({
  imports: [DatabaseModule, AuthModule],
  controllers: [NotificationsController],
  providers: [
    NotificationsService,
    ReminderScheduler,
    {
      provide: PUSH_ADAPTER,
      useFactory: () => createPushAdapter(),
    },
    { provide: APPOINTMENT_SOURCE, useClass: DatabaseAppointmentSource },
  ],
  exports: [NotificationsService, PUSH_ADAPTER],
})
export class NotificationsModule {}
