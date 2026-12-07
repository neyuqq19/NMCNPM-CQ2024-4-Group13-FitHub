import type {
  ApiErrorBody,
  CreateEquipmentRequest,
  CreateIncidentRequest,
  CreateMemberRequest,
  CreatePackageRequest,
  CurrentUser,
  EquipmentDetailDto,
  EquipmentPageDto,
  FreezeMembershipRequest,
  FreezeMembershipResponse,
  FreezePeriodDto,
  LoginRequest,
  LoginResponse,
  MemberDetailDto,
  MemberPage,
  MemberOverviewDto,
  OperationsReportDto,
  PackageDto,
  ResetMemberPasswordResponse,
  ResolveMaintenanceRequest,
  RetireEquipmentRequest,
  UpdateEquipmentRequest,
  UpdateMemberRequest,
  UpdatePackageRequest,
} from "@fithub/contracts";
type OperationsReportBucket = OperationsReportDto["period"]["bucket"];
const API_BASE =
  (import.meta as unknown as { env?: Record<string, string> }).env
    ?.VITE_API_BASE_URL || "http://127.0.0.1:3000";
export class ApiError extends Error {
  constructor(
    public status: number,
    public body: ApiErrorBody,
  ) {
    super(body.message);
  }
}
async function request(
  path: string,
  options: RequestInit = {},
): Promise<Response> {
  const token = sessionStorage.getItem("fithub_token");
  const headers = new Headers(options.headers);
  headers.set("Content-Type", "application/json");
  if (token) headers.set("Authorization", `Bearer ${token}`);
  let response: Response;
  try {
    response = await fetch(`${API_BASE}${path}`, {
      cache: "no-store",
      ...options,
      headers,
      signal: options.signal || AbortSignal.timeout(12000),
    });
  } catch {
    throw new ApiError(0, {
      code: "NETWORK_ERROR",
      message: "Không kết nối được máy chủ. Kiểm tra kết nối rồi thử lại.",
    });
  }
  if (response.ok) return response;
  const body = await response.json().catch(() => ({}));
  if (response.status === 401 && !path.endsWith("/login"))
    window.dispatchEvent(new Event("fithub:session-expired"));
  throw new ApiError(response.status, {
    ...body,
    message: body.message || "Không thể thực hiện yêu cầu.",
  });
}

export async function fetchFromApi<T>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const response = await request(path, options);
  return response.status === 204
    ? (undefined as T)
    : response.json().catch(() => ({}));
}

export async function fetchIncidentImage(id: string): Promise<Blob> {
  const response = await request(
    `/api/incidents/uploads/${encodeURIComponent(id)}/content`,
  );
  return response.blob();
}
export function getOperationsReport(
  query: { from: string; to: string; bucket: OperationsReportBucket },
  signal?: AbortSignal,
) {
  const params = new URLSearchParams(query);
  return fetchFromApi<OperationsReportDto>(`/api/reports/operations?${params}`, { signal });
}
export const apiService = {
  login: (body: LoginRequest) =>
    fetchFromApi<LoginResponse>("/api/auth/login", {
      method: "POST",
      body: JSON.stringify(body),
    }),
  me: () => fetchFromApi<CurrentUser>("/api/auth/me"),
  logout: () => fetchFromApi("/api/auth/logout", { method: "POST" }),
  getMembers: (query = "") =>
    fetchFromApi<MemberPage>(`/api/members${query ? `?${query}` : ""}`),
  getMemberOverview: () =>
    fetchFromApi<MemberOverviewDto>("/api/members/overview"),
  getMember: (id: string) =>
    fetchFromApi<MemberDetailDto>(`/api/members/${id}`),
  createMember: (body: CreateMemberRequest) =>
    fetchFromApi<MemberDetailDto>("/api/members", {
      method: "POST",
      body: JSON.stringify(body),
    }),
  updateMember: (id: string, body: UpdateMemberRequest) =>
    fetchFromApi<MemberDetailDto>(`/api/members/${id}`, {
      method: "PATCH",
      body: JSON.stringify(body),
    }),
  deactivateMember: (id: string, version: number, reason: string) =>
    fetchFromApi<MemberDetailDto>(`/api/members/${id}/deactivate`, {
      method: "POST",
      body: JSON.stringify({ version, reason }),
    }),
  resetMemberPassword: (id: string) =>
    fetchFromApi<ResetMemberPasswordResponse>(
      `/api/members/${id}/reset-password`,
      { method: "POST" },
    ),
  getPackages: (includeInactive = false) =>
    fetchFromApi<PackageDto[]>(
      `/api/packages${includeInactive ? "?includeInactive=true" : ""}`,
    ),
  createPackage: (body: CreatePackageRequest) =>
    fetchFromApi<PackageDto>("/api/packages", {
      method: "POST",
      body: JSON.stringify(body),
    }),
  updatePackage: (id: string, body: UpdatePackageRequest) =>
    fetchFromApi<PackageDto>(`/api/packages/${id}`, {
      method: "PATCH",
      body: JSON.stringify(body),
    }),
  freezeMembership: (id: string, body: FreezeMembershipRequest) =>
    fetchFromApi<FreezeMembershipResponse>(`/api/memberships/${id}/freeze`, {
      method: "POST",
      body: JSON.stringify(body),
    }),
  unfreezeMembership: (id: string) =>
    fetchFromApi<FreezeMembershipResponse>(`/api/memberships/${id}/unfreeze`, {
      method: "POST",
    }),
  getMembershipFreezes: (id: string) =>
    fetchFromApi<FreezePeriodDto[]>(`/api/memberships/${id}/freezes`),
  getEquipments: (query = "") =>
    fetchFromApi<EquipmentPageDto>(
      `/api/equipments${query ? `?${query}` : ""}`,
    ),
  getEquipment: (id: string) =>
    fetchFromApi<EquipmentDetailDto>(`/api/equipments/${id}`),
  createEquipment: (body: CreateEquipmentRequest) =>
    fetchFromApi<EquipmentDetailDto>("/api/equipments", {
      method: "POST",
      body: JSON.stringify(body),
    }),
  updateEquipment: (id: string, body: UpdateEquipmentRequest) =>
    fetchFromApi<EquipmentDetailDto>(`/api/equipments/${id}`, {
      method: "PATCH",
      body: JSON.stringify(body),
    }),
  reportEquipmentIncident: (id: string, body: CreateIncidentRequest) =>
    fetchFromApi<EquipmentDetailDto>(`/api/equipments/${id}/incidents`, {
      method: "POST",
      body: JSON.stringify(body),
    }),
  resolveEquipmentMaintenance: (id: string, body: ResolveMaintenanceRequest) =>
    fetchFromApi<EquipmentDetailDto>(
      `/api/equipments/${id}/resolve-maintenance`,
      {
        method: "POST",
        body: JSON.stringify(body),
      },
    ),
  retireEquipment: (id: string, body: RetireEquipmentRequest = {}) =>
    fetchFromApi<EquipmentDetailDto>(`/api/equipments/${id}/retire`, {
      method: "POST",
      body: JSON.stringify(body),
    }),
  getHealth: () => fetchFromApi("/api/health"),
};
