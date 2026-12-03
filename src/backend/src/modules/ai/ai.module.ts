import { Module } from "@nestjs/common";
import { AuthModule } from "../auth/auth.module";
import { AI_PROVIDER } from "./ai-provider.interface";
import { AiRateLimiter } from "./ai-rate-limiter";
import {
  AssistantController,
  WorkoutReplaceController,
} from "./exercise-assistant/assistant.controller";
import { AssistantService } from "./exercise-assistant/assistant.service";
import { FakeAiAdapter } from "./fake-ai.adapter";
import { GeminiAiAdapter } from "./gemini-ai.adapter";
import { TrainingPlansController } from "./training-plans/training-plans.controller";
import { TrainingPlansService } from "./training-plans/training-plans.service";

@Module({
  imports: [AuthModule],
  controllers: [
    TrainingPlansController,
    AssistantController,
    WorkoutReplaceController,
  ],
  providers: [
    AiRateLimiter,
    GeminiAiAdapter,
    FakeAiAdapter,
    {
      provide: AI_PROVIDER,
      inject: [GeminiAiAdapter, FakeAiAdapter],
      useFactory: (gemini: GeminiAiAdapter, fake: FakeAiAdapter) => {
        if (process.env.AI_PROVIDER_MODE === "FAKE") {
          if (process.env.NODE_ENV === "production") {
            throw new Error(
              "AI_PROVIDER_MODE=FAKE is forbidden when NODE_ENV=production.",
            );
          }
          return fake;
        }
        return gemini;
      },
    },
    TrainingPlansService,
    AssistantService,
  ],
  exports: [TrainingPlansService, AssistantService],
})
export class AiModule {}
