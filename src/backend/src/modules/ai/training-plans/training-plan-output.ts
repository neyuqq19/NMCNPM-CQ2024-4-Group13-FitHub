import type { GenerateTrainingPlanInput, RawAiTrainingPlanOutput } from "../ai-provider.interface";

// The provider supports a subset of JSON Schema. String syntax and all safety
// constraints are still checked by validateAndSanitizeAiPlan after generation.
export function trainingPlanResponseSchema(input: GenerateTrainingPlanInput) {
  return {
    type: "object",
    required: ["days"],
    properties: {
      days: {
        type: "array", minItems: input.daysPerWeek, maxItems: input.daysPerWeek,
        items: {
          type: "object",
          required: ["dayOfWeek", "focus", "estimatedMinutes", "exercises"],
          properties: {
            dayOfWeek: { type: "string", enum: input.availableDays },
            focus: { type: "string", description: "Nonempty session focus, at most 100 characters, no HTML or URLs." },
            estimatedMinutes: { type: "number", minimum: 10, maximum: input.sessionMinutes },
            exercises: {
              type: "array", minItems: 1, maxItems: 10,
              items: {
                type: "object",
                required: ["exerciseId", "sets", "reps", "restSeconds"],
                properties: {
                  exerciseId: { type: "string", enum: input.allowedExercises.map(ex => ex.id) },
                  sets: { type: "integer", minimum: 1, maximum: 8 },
                  reps: { type: "string", description: "1-2 digit count or range, e.g. 10 or 8-12. Timed holds use s or m, e.g. 30s or 1-2m. Never spell out units or add prose." },
                  restSeconds: { type: "integer", minimum: 15, maximum: 300 },
                  notes: { type: "string", description: "Optional note, at most 200 characters, no HTML or URLs." },
                },
              },
            },
          },
        },
      },
      warnings: { type: "array", items: { type: "string", description: "At most 250 characters, no HTML or URLs." } },
    },
  };
}

// Lossless unit aliases only: keep the numbers/ranges and all other fields.
// Do not repair unsafe/malformed values; the existing validator must reject them.
export function normalizeTrainingPlanUnits(raw: RawAiTrainingPlanOutput): RawAiTrainingPlanOutput {
  if (!raw || !Array.isArray(raw.days)) return raw;
  return {
    ...raw,
    days: raw.days.map(day => !day || !Array.isArray(day.exercises) ? day : ({
      ...day,
      exercises: day.exercises.map(ex => !ex || typeof ex.reps !== "string" ? ex : ({
        ...ex,
        reps: ex.reps.trim()
          .replace(/^(\d{1,2}(?:\s*-\s*\d{1,2})?)\s*(?:seconds?|secs?)$/i, "$1s")
          .replace(/^(\d{1,2}(?:\s*-\s*\d{1,2})?)\s*(?:minutes?|mins?)$/i, "$1m"),
      })),
    })),
  };
}
