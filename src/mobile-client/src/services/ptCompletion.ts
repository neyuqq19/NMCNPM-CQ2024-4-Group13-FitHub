import type {
  AppointmentDto,
  CompletionResultDto,
  ConfirmCompletionRequest,
} from "@fithub/contracts";
import { mobileRequest } from "../api";

export function canComplete(appointment: AppointmentDto, now = Date.now()) {
  const start = Date.parse(appointment.startTime);
  const end = Date.parse(appointment.endTime);
  return (
    appointment.status === "CONFIRMED" &&
    appointment.ptSessionState === "HELD" &&
    end - start >= 3600_000 &&
    end <= now
  );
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
