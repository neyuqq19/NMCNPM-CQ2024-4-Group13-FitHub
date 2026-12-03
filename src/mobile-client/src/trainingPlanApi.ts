import type {
  ApplyTrainingPlanRequest,
  CurrentTrainingPlanResponse,
  ExerciseFilterOptionsDto,
  TrainingPlanDraftDto,
  TrainingPlanDto,
  TrainingPlanPreviewRequest,
} from "@fithub/contracts";
import { mobileRequest } from "./api";

export interface PlanConnection {
  baseUrl: string;
  token: string;
}
const path = "/api/ai/training-plans";

export function currentPlan(c: PlanConnection) {
  return mobileRequest<CurrentTrainingPlanResponse>(
    c.baseUrl,
    path + "/my/current",
    {},
    c.token,
  );
}
export function previewPlan(
  c: PlanConnection,
  body: TrainingPlanPreviewRequest,
) {
  // The provider may retry after a 15-second timeout before returning a draft.
  return mobileRequest<TrainingPlanDraftDto>(
    c.baseUrl,
    path + "/preview",
    { method: "POST", body: JSON.stringify(body) },
    c.token,
    60000,
  );
}
export function applyPlan(
  c: PlanConnection,
  draftId: string,
  body: ApplyTrainingPlanRequest,
) {
  return mobileRequest<TrainingPlanDto>(
    c.baseUrl,
    path + "/" + encodeURIComponent(draftId) + "/apply",
    { method: "POST", body: JSON.stringify(body) },
    c.token,
  );
}

export function planCatalog(c: PlanConnection) {
  return mobileRequest<ExerciseFilterOptionsDto>(
    c.baseUrl,
    "/api/exercises/filters",
    {},
    c.token,
  );
}
