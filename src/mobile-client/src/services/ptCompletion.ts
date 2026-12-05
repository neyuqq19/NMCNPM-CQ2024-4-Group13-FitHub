import type {
  AppointmentDto,
  CompletionResultDto,
  ConfirmCompletionRequest,
} from "@fithub/contracts";
import { mobileRequest } from "../api";
import { completionEligibility } from "../completionEligibility";

export function canComplete(appointment: AppointmentDto, now = Date.now()) {
  return completionEligibility(appointment, now).eligible;
}

export function confirmCompletion(
  baseUrl: string,
  token: string,
  appointmentId: string,
  body: ConfirmCompletionRequest,
) {
  return mobileRequest<CompletionResultDto>(
    baseUrl,
    `/api/appointments/${encodeURIComponent(appointmentId)}/confirm-completion`,
    { method: "POST", body: JSON.stringify(body) },
    token,
  );
}
