import { Module } from '@nestjs/common';
import { AppController } from './app.controller';
import { DatabaseModule } from './database/database.module';
import { AuthModule } from './modules/auth/auth.module';
import { MembersModule } from './modules/members/members.module';
import { PackagesModule } from './modules/packages/packages.module';
import { CheckInsModule } from './modules/check-ins/check-ins.module';
import { SalesModule } from './modules/sales/sales.module';
import { PaymentsModule } from './modules/payments/payments.module';
import { WorkoutsModule } from './modules/workouts/workouts.module';
import { MembershipsModule } from './modules/memberships/memberships.module';
import { EquipmentsModule } from './modules/equipments/equipments.module';
import { TrainersModule } from './modules/trainers/trainers.module';
import { PtBookingsModule } from './modules/pt-bookings/pt-bookings.module';
import { Pa5Module } from './modules/pa5/pa5.module';
import { ExercisesModule } from './modules/exercises/exercises.module';
import { ProgressModule } from './modules/progress/progress.module';
import { AiModule } from './modules/ai/ai.module';

@Module({
  imports: [
    DatabaseModule,
    AuthModule,
    MembersModule,
    PackagesModule,
    CheckInsModule,
    SalesModule,
    PaymentsModule,
    WorkoutsModule,
    MembershipsModule,
    EquipmentsModule,
    TrainersModule,
    PtBookingsModule,
    Pa5Module,
    ExercisesModule,
    ProgressModule,
    AiModule,
  ],
  controllers: [AppController],
})
export class AppModule {}
