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
import { AssistantService } from "./assistant.service";

// UC19 — Trợ lý tập luyện và gợi ý đổi bài (MEMBER-only).
@Controller("api/ai/exercise-assistant")
export class AssistantController {
  constructor(
    @Inject(AssistantService) private readonly service: AssistantService,
  ) {}

  @Get("conversations/my")
  @Header("Cache-Control", "no-store")
  getMyConversation(@Headers("authorization") header?: string) {
    return this.service.getMyConversation(header);
  }

  @Post("chat")
  chat(@Body() body: unknown, @Headers("authorization") header?: string) {
    return this.service.chat(header, body);
  }

  @Post("swap-suggestions")
  swapSuggestions(
    @Body() body: unknown,
    @Headers("authorization") header?: string,
  ) {
    return this.service.swapSuggestions(header, body);
  }
}

// UC19 — Mutation thay bài trong buổi tập đang diễn ra.
@Controller("api/workouts")
export class WorkoutReplaceController {
  constructor(
    @Inject(AssistantService) private readonly service: AssistantService,
  ) {}

  @Post(":sessionId/exercises/:workoutExerciseId/replace")
  replaceExercise(
    @Param("sessionId") sessionId: string,
    @Param("workoutExerciseId") workoutExerciseId: string,
    @Body() body: unknown,
    @Headers("authorization") header?: string,
  ) {
    return this.service.replaceWorkoutExercise(
      header,
      sessionId,
      workoutExerciseId,
      body,
    );
  }
}
