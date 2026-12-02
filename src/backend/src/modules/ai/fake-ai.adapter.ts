import { Injectable } from "@nestjs/common";
import type {
  AiProvider,
  AnswerExerciseQuestionInput,
  GenerateTrainingPlanInput,
  RankSwapCandidatesInput,
  RawAiChatOutput,
  RawAiSwapOutput,
  RawAiTrainingPlanOutput,
} from "./ai-provider.interface";

/**
 * Simulated AiProvider for local QA/integration testing when AI_PROVIDER_MODE=FAKE.
 * Strictly picks exercises from the validated catalog candidates passed by the server.
 */
@Injectable()
export class FakeAiAdapter implements AiProvider {
  async generateTrainingPlan(
    input: GenerateTrainingPlanInput,
  ): Promise<RawAiTrainingPlanOutput> {
    const pool = input.allowedExercises;
    const perDay = Math.min(3, pool.length);
    const days = input.availableDays.map((dayOfWeek, dayIdx) => {
      const picked = [];
      for (let i = 0; i < perDay; i++) {
        const ex = pool[(dayIdx + i) % pool.length];
        picked.push({
          exerciseId: ex.id,
          sets: input.healthDisclosureStatus === "NOT_ANSWERED" ? 2 : 3,
          reps: "10-12",
          restSeconds: 60,
          notes: "Mô phỏng bởi FakeAiAdapter",
        });
      }
      return {
        dayOfWeek,
        focus: `Buổi ${dayIdx + 1} - ${input.goal}`,
        estimatedMinutes: Math.min(input.sessionMinutes, 40),
        exercises: picked,
      };
    });

    return {
      days,
      warnings: ["[SIMULATED] Kế hoạch sinh bởi FakeAiAdapter để kiểm thử QA."],
    };
  }

  async answerExerciseQuestion(
    input: AnswerExerciseQuestionInput,
  ): Promise<RawAiChatOutput> {
    const first = input.catalogContext[0];
    return {
      answer: first
        ? `[SIMULATED] Hãy tập trung giữ form chuẩn cho bài ${first.name} và kiểm soát nhịp thở.`
        : "[SIMULATED] Hãy khởi động kỹ trước khi tập và giữ đúng tư thế.",
      referencedExerciseIds: first ? [first.id] : [],
      safetyNotice:
        "Phản hồi mô phỏng từ FakeAiAdapter, không thay thế tư vấn chuyên môn y tế.",
    };
  }

  async rankSwapCandidates(
    input: RankSwapCandidatesInput,
  ): Promise<RawAiSwapOutput> {
    return {
      options: input.candidates.slice(0, 3).map((c) => ({
        exerciseId: c.id,
        rationale: `[SIMULATED] Thay thế phù hợp cho ${input.targetExerciseName} cùng nhóm cơ ${c.primaryMuscle}.`,
      })),
    };
  }
}
