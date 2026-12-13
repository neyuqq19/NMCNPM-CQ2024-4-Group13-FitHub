import {
  Injectable,
  Logger,
  OnModuleInit,
  ServiceUnavailableException,
  UnprocessableEntityException,
} from "@nestjs/common";
import { getAppConfig } from "../../config/configuration";
import { normalizeTrainingPlanUnits, trainingPlanResponseSchema } from "./training-plans/training-plan-output";
import type {
  AiProvider,
  AnswerExerciseQuestionInput,
  GenerateTrainingPlanInput,
  RankSwapCandidatesInput,
  RawAiChatOutput,
  RawAiSwapOutput,
  RawAiTrainingPlanOutput,
} from "./ai-provider.interface";

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

@Injectable()
export class GeminiAiAdapter implements AiProvider, OnModuleInit {
  onModuleInit() {
    const { geminiApiKey, geminiModel, timeoutMs, maxRetries } = getAppConfig().ai;
    const configured = Boolean(geminiApiKey && !geminiApiKey.startsWith("replace-with-"));
    const mode = process.env.AI_PROVIDER_MODE === "FAKE" ? "FAKE" : "GEMINI";
    this.logger.log(
      JSON.stringify({
        event: "ai.config.checked",
        providerMode: mode,
        configured,
        model: geminiModel,
        timeoutMs,
        maxRetries,
      }),
    );
    if (!configured && mode === "GEMINI") {
      this.logger.warn("GEMINI_API_KEY is not configured; AI endpoints will return 503 AI_UNAVAILABLE.");
    }
  }
  private readonly logger = new Logger(GeminiAiAdapter.name);

  private assertConfigured() {
    const { geminiApiKey, geminiModel, timeoutMs, maxRetries } = getAppConfig().ai;
    if (!geminiApiKey || geminiApiKey.startsWith("replace-with-")) {
      throw new ServiceUnavailableException({
        code: "AI_UNAVAILABLE",
        message: "Dịch vụ AI hiện chưa được cấu hình hoặc tạm thời gián đoạn.",
      });
    }
    return { geminiApiKey, geminiModel, timeoutMs, maxRetries };
  }

  private async callGeminiJson<T>(
    routeTag: string,
    requestId: string,
    systemPrompt: string,
    userPayload: unknown,
    responseJsonSchema?: Record<string, unknown>,
  ): Promise<T> {
    const { geminiApiKey, geminiModel, timeoutMs, maxRetries } = this.assertConfigured();
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      geminiModel,
    )}:generateContent`;

    const body = JSON.stringify({
      systemInstruction: { parts: [{ text: systemPrompt }] },
      contents: [{ role: "user", parts: [{ text: JSON.stringify(userPayload) }] }],
      generationConfig: {
        responseMimeType: "application/json",
        temperature: 0.2,
        ...(responseJsonSchema ? { responseJsonSchema } : {}),
      },
    });

    const maxAttempts = 1 + Math.min(2, maxRetries);
    let lastError: unknown;

    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      const startedAt = Date.now();
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);

      try {
        const res = await fetch(endpoint, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-goog-api-key": geminiApiKey,
          },
          body,
          signal: controller.signal,
        });
        clearTimeout(timer);

        const durationMs = Date.now() - startedAt;
        this.logger.log(
          JSON.stringify({
            route: routeTag,
            requestId,
            attempt,
            providerStatus: res.status,
            durationMs,
          }),
        );

        if (res.status === 429 || res.status >= 500) {
          lastError = new Error(`Transient provider status ${res.status}`);
          if (attempt < maxAttempts) {
            await sleep(Math.min(1000, 250 * attempt));
            continue;
          }
          throw new ServiceUnavailableException({
            code: "AI_UNAVAILABLE",
            message: "Dịch vụ AI đang quá tải hoặc tạm thời gián đoạn. Vui lòng thử lại sau.",
          });
        }

        if (!res.ok) {
          // 4xx permanent error — do not retry.
          throw new UnprocessableEntityException({
            code: "AI_OUTPUT_REJECTED",
            message: "Không thể xử lý yêu cầu AI với dữ liệu hiện tại.",
          });
        }

        const json = (await res.json()) as {
          candidates?: {
            finishReason?: string;
            content?: { parts?: { text?: string }[] };
          }[];
        };

        const finishReason = json.candidates?.[0]?.finishReason;
        if (finishReason === "SAFETY" || finishReason === "RECITATION") {
          throw new UnprocessableEntityException({
            code: "SAFETY_REVIEW_REQUIRED",
            message: "Nội dung yêu cầu cần được chuyên gia/HLV đánh giá trực tiếp.",
          });
        }

        const rawText = json.candidates?.[0]?.content?.parts?.[0]?.text;
        if (!rawText) {
          throw new UnprocessableEntityException({
            code: "AI_OUTPUT_REJECTED",
            message: "Phản hồi từ AI không đúng định dạng.",
          });
        }

        try {
          return JSON.parse(rawText) as T;
        } catch {
          throw new UnprocessableEntityException({
            code: "AI_OUTPUT_REJECTED",
            message: "Phản hồi từ AI không phải JSON hợp lệ.",
          });
        }
      } catch (err) {
        clearTimeout(timer);
        if (
          err instanceof ServiceUnavailableException ||
          err instanceof UnprocessableEntityException
        ) {
          throw err;
        }
        lastError = err;
        this.logger.warn(
          JSON.stringify({
            route: routeTag,
            requestId,
            attempt,
            providerStatus: "NETWORK_OR_TIMEOUT",
            durationMs: Date.now() - startedAt,
          }),
        );
        if (attempt < maxAttempts) {
          await sleep(Math.min(1000, 250 * attempt));
          continue;
        }
      }
    }

    throw new ServiceUnavailableException({
      code: "AI_UNAVAILABLE",
      message: "Không thể kết nối tới dịch vụ AI. Vui lòng thử lại sau.",
      cause: lastError instanceof Error ? lastError.message : undefined,
    });
  }

  async generateTrainingPlan(
    input: GenerateTrainingPlanInput,
  ): Promise<RawAiTrainingPlanOutput> {
    const systemPrompt = [
      "You are a fitness plan structuring assistant for FitHub.",
      "Return ONLY valid JSON matching { days: [{ dayOfWeek, focus, estimatedMinutes, exercises: [{ exerciseId, sets, reps, restSeconds, notes }] }], warnings?: string[] }.",
      "CRITICAL: Use ONLY exerciseId values present in allowedExercises. Never invent IDs, HTML, or URLs.",
      'reps MUST be a string containing a 1-2 digit count or range, optionally followed by s (seconds) or m (minutes): "10", "8-12", "30s", "1-2m". Never write "seconds", "minutes", "per side", or other prose inside reps; put instructions in notes.',
      "Return exactly daysPerWeek unique days from availableDays, with no duplicate exerciseId within a day. Respect sessionMinutes, sets 1..8, and restSeconds 15..300.",
      "Respect healthDisclosureStatus and limitationCodes conservatively.",
    ].join(" ");

    const output = await this.callGeminiJson<RawAiTrainingPlanOutput>(
      "uc18.training-plans.preview",
      input.requestId,
      systemPrompt,
      {
        goal: input.goal,
        daysPerWeek: input.daysPerWeek,
        availableDays: input.availableDays,
        sessionMinutes: input.sessionMinutes,
        equipmentCodes: input.equipmentCodes,
        healthDisclosureStatus: input.healthDisclosureStatus,
        limitationCodes: input.limitationCodes,
        allowedExercises: input.allowedExercises,
      },
      trainingPlanResponseSchema(input),
    );
    return normalizeTrainingPlanUnits(output);
  }

  async answerExerciseQuestion(
    input: AnswerExerciseQuestionInput,
  ): Promise<RawAiChatOutput> {
    const systemPrompt = [
      "You are FitHub's exercise technique assistant.",
      "Return ONLY valid JSON: { answer: string, referencedExerciseIds: string[], safetyNotice: string | null }.",
      "Base exercise guidance ONLY on catalogContext. Never diagnose injuries or prescribe medical treatment.",
      "Never include HTML or external URLs.",
    ].join(" ");

    return this.callGeminiJson<RawAiChatOutput>(
      "uc19.assistant.chat",
      input.requestId,
      systemPrompt,
      {
        message: input.message,
        catalogContext: input.catalogContext,
      },
    );
  }

  async rankSwapCandidates(
    input: RankSwapCandidatesInput,
  ): Promise<RawAiSwapOutput> {
    const systemPrompt = [
      "You rank up to 3 safe exercise alternatives from candidates.",
      "Return ONLY valid JSON: { options: [{ exerciseId: string, rationale: string }] }.",
      "CRITICAL: Every exerciseId MUST be from candidates. Maximum 3 options.",
    ].join(" ");

    return this.callGeminiJson<RawAiSwapOutput>(
      "uc19.assistant.swap-suggestions",
      input.requestId,
      systemPrompt,
      {
        targetExerciseName: input.targetExerciseName,
        reason: input.reason,
        candidates: input.candidates,
      },
    );
  }
}
