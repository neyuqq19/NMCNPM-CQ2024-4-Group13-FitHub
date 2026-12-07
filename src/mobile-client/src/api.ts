import { Platform } from "react-native";
import * as Crypto from "expo-crypto";
import Constants from "expo-constants";
import { resolveApiBaseUrl } from "./apiBaseUrl";
import { deviceId } from "./session";
import type {
  CurrentUser,
  LoginResponse,
  MobileSession,
  MyMembershipSummary,
} from "./types";
export type EmailVerification = {
  verificationId: string;
  emailMasked: string;
  expiresAt: string;
  resendAt: string;
  deliveryStatus: "SENDING" | "SENT" | "FAILED";
};
export class MobileApiError extends Error {
  constructor(
    public status: number,
    public body: {
      code?: string;
      message: string;
      retryAt?: string;
      verification?: EmailVerification;
      fieldErrors?: Record<string, string | string[]>;
    },
  ) {
    super(body.message);
  }
}
export function getDefaultApiBaseUrl() {
  const hostUri =
    Constants.expoConfig?.hostUri ||
    (Constants as any).manifest2?.extra?.expoGo?.debuggerHost ||
    (Constants as any).manifest?.debuggerHost;

  const browser = globalThis as unknown as { location?: { hostname: string } };
  return resolveApiBaseUrl({
    explicitUrl: process.env.EXPO_PUBLIC_API_URL,
    platform: Platform.OS,
    expoHost: hostUri,
    browserHost: browser.location?.hostname,
  });
}
export const DEFAULT_API_BASE_URL = getDefaultApiBaseUrl();
let onExpired: () => void = () => {};
export function setSessionExpiredHandler(callback: () => void) {
  onExpired = callback;
}
export async function mobileRequest<T>(
  baseUrl: string,
  path: string,
  options: RequestInit = {},
  token?: string,
  timeoutMs = 12000,
): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  const externalSignal = options.signal;
  const onExternalAbort = () => controller.abort();
  if (externalSignal) {
    if (externalSignal.aborted) controller.abort();
    else externalSignal.addEventListener("abort", onExternalAbort, { once: true });
  }
  try {
    let response: Response;
    try {
      response = await fetch(`${baseUrl.trim().replace(/\/+$/, "")}${path}`, {
        ...options,
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
          ...options.headers,
        },
        signal: controller.signal,
      });
    } catch {
      if (externalSignal?.aborted) {
        throw new MobileApiError(0, {
          code: "ABORTED",
          message: "Yêu cầu đã bị hủy.",
        });
      }
      throw new MobileApiError(0, {
        code: "NETWORK_ERROR",
        message:
          "Không kết nối được máy chủ. Vui lòng kiểm tra kết nối và thử lại.",
      });
    }
    const body = await response.json().catch(() => ({}));
    if (!response.ok) {
      if (response.status === 401 && token) onExpired();
      throw new MobileApiError(response.status, {
        ...body,
        message: Array.isArray(body.message)
          ? body.message.join("; ")
          : body.message || "Không thể hoàn tất yêu cầu.",
      });
    }
    return body;
  } finally {
    clearTimeout(timer);
    if (externalSignal) externalSignal.removeEventListener("abort", onExternalAbort);
  }
}
export async function loginMobile(
  baseUrl: string,
  identifier: string,
  password: string,
): Promise<MobileSession> {
  const requestId = Crypto.randomUUID();
  try {
    const data = await mobileRequest<
      LoginResponse & { membership: MyMembershipSummary }
    >(baseUrl, "/api/auth/login", {
      method: "POST",
      body: JSON.stringify({
        identifier,
        password,
        platform: "MOBILE",
        deviceId: await deviceId(),
        requestId,
      }),
    });
    if (data.user.role !== "MEMBER" || !data.accessToken) {
      if (data.accessToken) await logoutMobile(baseUrl, data.accessToken);
      throw new Error("Ứng dụng này dành cho tài khoản hội viên.");
    }
    const membership =
      data.membership ||
      (await mobileRequest<MyMembershipSummary>(
        baseUrl,
        "/api/auth/membership",
        {},
        data.accessToken,
      ));
    return {
      ...data,
      accessToken: data.accessToken,
      membership,
      source: "API",
    };
  } catch (e) {
    throw e;
  }
}
export async function restoreMobileSession(
  baseUrl: string,
  token: string,
): Promise<MobileSession> {
  const user = await mobileRequest<CurrentUser>(
    baseUrl,
    "/api/auth/me",
    {},
    token,
  );
  if (user.role !== "MEMBER")
    throw new MobileApiError(401, {
      message: "Tài khoản không được dùng ứng dụng hội viên.",
    });
  const membership = await mobileRequest<MyMembershipSummary>(
    baseUrl,
    "/api/auth/membership",
    {},
    token,
  );
  return { user, accessToken: token, expiresAt: "", membership, source: "API" };
}
export const refreshMyMembership = (baseUrl: string, session: MobileSession) =>
  mobileRequest<MyMembershipSummary>(
    baseUrl,
    "/api/auth/membership",
    {},
    session.accessToken,
  );
export const logoutMobile = (baseUrl: string, token: string) =>
  mobileRequest(baseUrl, "/api/auth/logout", { method: "POST" }, token);
export const registerMobile = (
  baseUrl: string,
  payload: import("@fithub/contracts").RegisterRequest,
) =>
  mobileRequest<import("@fithub/contracts").RegisterResponse>(
    baseUrl,
    "/api/auth/register",
    {
      method: "POST",
      body: JSON.stringify(payload),
    },
  );
export const resendEmailOtp = (baseUrl: string, verificationId: string) =>
  mobileRequest<EmailVerification>(baseUrl, "/api/auth/resend-email-otp", {
    method: "POST",
    body: JSON.stringify({ verificationId }),
  });
export const verifyEmailOtp = (
  baseUrl: string,
  verificationId: string,
  code: string,
  password: string,
  confirmPassword: string,
) =>
  mobileRequest<{ verified: boolean; message: string }>(
    baseUrl,
    "/api/auth/verify-email",
    {
      method: "POST",
      body: JSON.stringify({ verificationId, code, password, confirmPassword }),
    },
  );

export const getMyCheckInSummary = (baseUrl: string, session: MobileSession) =>
  mobileRequest<import("@fithub/contracts").MyCheckInSummaryDto>(
    baseUrl,
    "/api/check-ins/my/summary",
    {},
    session.accessToken,
  );

// ===== UC13 — Nhật ký tập luyện =====
type WorkoutHistoryResponse =
  import("@fithub/contracts").WorkoutHistoryResponse;
type WorkoutSessionDto = import("@fithub/contracts").WorkoutSessionDto;
type PersonalRecordDto = import("@fithub/contracts").PersonalRecordDto;
type CreateWorkoutSessionRequest =
  import("@fithub/contracts").CreateWorkoutSessionRequest;

export const getMyWorkouts = (
  baseUrl: string,
  session: MobileSession,
  query: { page?: number; pageSize?: number } = {},
) => {
  const params = new URLSearchParams();
  if (query.page) params.set("page", String(query.page));
  if (query.pageSize) params.set("pageSize", String(query.pageSize));
  const qs = params.toString();
  return mobileRequest<WorkoutHistoryResponse>(
    baseUrl,
    `/api/workouts/my${qs ? `?${qs}` : ""}`,
    {},
    session.accessToken,
  );
};
export const getMyPersonalRecords = (baseUrl: string, session: MobileSession) =>
  mobileRequest<PersonalRecordDto[]>(
    baseUrl,
    "/api/workouts/my/records",
    {},
    session.accessToken,
  );
export const saveWorkout = (
  baseUrl: string,
  session: MobileSession,
  body: CreateWorkoutSessionRequest,
  id?: string,
) =>
  mobileRequest<WorkoutSessionDto>(
    baseUrl,
    id ? `/api/workouts/${id}` : "/api/workouts",
    { method: id ? "PUT" : "POST", body: JSON.stringify(body) },
    session.accessToken,
  );
export const deleteWorkout = (
  baseUrl: string,
  session: MobileSession,
  id: string,
) =>
  mobileRequest<{ id: string; deleted: boolean }>(
    baseUrl,
    `/api/workouts/${id}`,
    { method: "DELETE" },
    session.accessToken,
  );

export const getMyMembershipDetail = (
  baseUrl: string,
  session: MobileSession,
) =>
  mobileRequest<import("@fithub/contracts").MyMembershipDetailDto>(
    baseUrl,
    "/api/memberships/my/detail",
    {},
    session.accessToken,
  );

export const freezeMyMembership = (
  baseUrl: string,
  session: MobileSession,
  membershipId: string,
  body: import("@fithub/contracts").FreezeMembershipRequest,
) =>
  mobileRequest<import("@fithub/contracts").FreezeMembershipResponse>(
    baseUrl,
    `/api/memberships/${membershipId}/freeze`,
    {
      method: "POST",
      body: JSON.stringify(body),
    },
    session.accessToken,
  );

// ===== UC16 — Thông báo =====
export const getMyNotifications = (
  baseUrl: string,
  session: MobileSession,
  query: { type?: "PT_REMINDER" | "PACKAGE_EXPIRY"; unreadOnly?: boolean; pageSize?: number } = {},
) => {
  const params = new URLSearchParams();
  if (query.type) params.set("type", query.type);
  if (query.unreadOnly) params.set("unreadOnly", "true");
  if (query.pageSize) params.set("pageSize", String(query.pageSize));
  const qs = params.toString();
  return mobileRequest<import("@fithub/contracts").NotificationListResponse>(
    baseUrl,
    `/api/notifications/my${qs ? `?${qs}` : ""}`,
    {},
    session.accessToken,
  );
};
export const markNotificationRead = (
  baseUrl: string,
  session: MobileSession,
  id: string,
) =>
  mobileRequest<import("@fithub/contracts").NotificationReadResponse>(
    baseUrl,
    `/api/notifications/${id}/read`,
    { method: "PATCH" },
    session.accessToken,
  );
export const markAllNotificationsRead = (
  baseUrl: string,
  session: MobileSession,
) =>
  mobileRequest<import("@fithub/contracts").MarkAllReadResponse>(
    baseUrl,
    "/api/notifications/read-all",
    { method: "POST" },
    session.accessToken,
  );
// NTF-05: remember this phone so reminders can also be pushed to it.
export const registerPushDevice = async (
  baseUrl: string,
  session: MobileSession,
  pushToken: string,
) =>
  mobileRequest<import("@fithub/contracts").PushDeviceDto>(
    baseUrl,
    "/api/notifications/devices",
    {
      method: "POST",
      body: JSON.stringify({
        deviceId: await deviceId(),
        platform: "MOBILE",
        pushToken,
      } satisfies import("@fithub/contracts").RegisterPushDeviceRequest),
    },
    session.accessToken,
  );

// ===== UC12 — Thư viện bài tập =====

export interface ExerciseQueryParams {
  q?: string;
  muscle?: string;
  equipment?: string;
  movement?: string;
  page?: number;
  pageSize?: number;
}

export const getExerciseFilters = (
  baseUrl: string,
  session: MobileSession,
  signal?: AbortSignal,
) =>
  mobileRequest<import("@fithub/contracts").ExerciseFilterOptionsDto>(
    baseUrl,
    "/api/exercises/filters",
    { signal },
    session.accessToken,
  );

export const getExercises = (
  baseUrl: string,
  session: MobileSession,
  query: ExerciseQueryParams = {},
  signal?: AbortSignal,
) => {
  const params = new URLSearchParams();
  if (query.q?.trim()) params.set("q", query.q.trim());
  if (query.muscle) params.set("muscle", query.muscle);
  if (query.equipment) params.set("equipment", query.equipment);
  if (query.movement) params.set("movement", query.movement);
  params.set("page", String(query.page ?? 1));
  params.set("pageSize", String(query.pageSize ?? 20));
  return mobileRequest<import("@fithub/contracts").ExercisePageDto>(
    baseUrl,
    `/api/exercises?${params.toString()}`,
    { signal },
    session.accessToken,
  );
};

export const getExerciseDetail = (
  baseUrl: string,
  session: MobileSession,
  id: string,
  signal?: AbortSignal,
) =>
  mobileRequest<import("@fithub/contracts").ExerciseDetailDto>(
    baseUrl,
    `/api/exercises/${encodeURIComponent(id)}`,
    { signal },
    session.accessToken,
  );

export const getExerciseHistory = (
  baseUrl: string,
  session: MobileSession,
  id: string,
  signal?: AbortSignal,
) =>
  mobileRequest<import("@fithub/contracts").ExerciseHistorySessionDto[]>(
    baseUrl,
    `/api/exercises/${encodeURIComponent(id)}/history`,
    { signal },
    session.accessToken,
  );

// ===== UC14 — Tiến độ 1RM & phục hồi =====
export const getMyProgress = (
  baseUrl: string,
  session: MobileSession,
  query: { from: string; to: string },
  signal?: AbortSignal,
) => {
  const params = new URLSearchParams({ from: query.from, to: query.to });
  return mobileRequest<import("@fithub/contracts").ProgressSummaryResponseDto>(
    baseUrl,
    `/api/progress/my?${params.toString()}`,
    { signal },
    session.accessToken,
  );
};

export const updateMyBodyMetrics = (
  baseUrl: string,
  session: MobileSession,
  body: import("@fithub/contracts").UpdateBodyMetricsRequest,
) =>
  mobileRequest<import("@fithub/contracts").BodyMetricsDto>(
    baseUrl,
    "/api/progress/my/body-metrics",
    { method: "PUT", body: JSON.stringify(body) },
    session.accessToken,
  );

export const getMyAiConversation = (
  baseUrl: string,
  session: MobileSession,
) =>
  mobileRequest<import("@fithub/contracts").MyAiConversationsResponse>(
    baseUrl,
    "/api/ai/exercise-assistant/conversations/my",
    {},
    session.accessToken,
  );

export const chatWithExerciseAssistant = (
  baseUrl: string,
  session: MobileSession,
  body: import("@fithub/contracts").AiChatRequest,
) =>
  mobileRequest<import("@fithub/contracts").AiChatResponse>(
    baseUrl,
    "/api/ai/exercise-assistant/chat",
    { method: "POST", body: JSON.stringify(body) },
    session.accessToken,
  );

export const getWorkout = (baseUrl: string, session: MobileSession, id: string) =>
  mobileRequest<WorkoutSessionDto>(
    baseUrl,
    `/api/workouts/${encodeURIComponent(id)}`,
    {},
    session.accessToken,
  );

export const requestExerciseSwapSuggestions = (
  baseUrl: string,
  session: MobileSession,
  body: import("@fithub/contracts").SwapSuggestionsRequest,
) =>
  mobileRequest<import("@fithub/contracts").SwapSuggestionsResponse>(
    baseUrl,
    "/api/ai/exercise-assistant/swap-suggestions",
    { method: "POST", body: JSON.stringify(body) },
    session.accessToken,
  );

export const replaceWorkoutExercise = (
  baseUrl: string,
  session: MobileSession,
  sessionId: string,
  workoutExerciseId: string,
  body: import("@fithub/contracts").ReplaceWorkoutExerciseRequest,
) =>
  mobileRequest<import("@fithub/contracts").ReplaceWorkoutExerciseResponse>(
    baseUrl,
    `/api/workouts/${encodeURIComponent(sessionId)}/exercises/${encodeURIComponent(workoutExerciseId)}/replace`,
    { method: "POST", body: JSON.stringify(body) },
    session.accessToken,
  );

// ===== UC04 — Hồ sơ hội viên cá nhân =====
export const getMyProfile = (baseUrl: string, session: MobileSession) =>
  mobileRequest<import("@fithub/contracts").MyProfileDto>(
    baseUrl,
    "/api/members/me",
    {},
    session.accessToken,
  );

export const updateMyProfile = (
  baseUrl: string,
  session: MobileSession,
  body: import("@fithub/contracts").UpdateMyProfileRequest,
) =>
  mobileRequest<import("@fithub/contracts").MyProfileDto>(
    baseUrl,
    "/api/members/me",
    { method: "PATCH", body: JSON.stringify(body) },
    session.accessToken,
  );

// UC05 — lịch sử bảo lưu của một gói (mới nhất trước).
export const getMembershipFreezes = (
  baseUrl: string,
  session: MobileSession,
  membershipId: string,
) =>
  mobileRequest<import("@fithub/contracts").FreezePeriodDto[]>(
    baseUrl,
    `/api/memberships/${membershipId}/freezes`,
    {},
    session.accessToken,
  );
