import { FcmPushAdapter } from "./fcm-push.adapter";
import { Module } from "@nestjs/common";
import { DatabaseModule } from "../../database/database.module";
import { AuthModule } from "../auth/auth.module";
import { APPOINTMENT_SOURCE, DatabaseAppointmentSource } from "./appointment-source";
import { NotificationsController } from "./notifications.controller";
import { NotificationsService } from "./notifications.service";
import { PUSH_ADAPTER, SimulatedPushAdapter } from "./push.adapter";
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
      useFactory: () =>
        process.env.FIREBASE_SERVICE_ACCOUNT_PATH
          ? new FcmPushAdapter(process.env.FIREBASE_SERVICE_ACCOUNT_PATH)
          : new SimulatedPushAdapter(),
    },
    { provide: APPOINTMENT_SOURCE, useClass: DatabaseAppointmentSource },
  ],
  exports: [NotificationsService, PUSH_ADAPTER],
})
export class NotificationsModule {}
