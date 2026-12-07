import type {
  AppointmentDto,
  EquipmentStatus,
  IncidentSeverity,
  IncidentStatus,
} from "./index";

export type EquipmentIncidentType = "DAMAGE" | "ELECTRICAL" | "NOISE" | "OTHER";
export interface CompletionQrDto {
  appointmentId: string;
  qrPayload: string;
  manualCode: string;
  serverNow: string;
  expiresAt: string;
}
export interface ConfirmCompletionRequest {
  requestId: string;
  qrPayload: string;
}
export interface CompletionResultDto {
  appointment: AppointmentDto;
  completedAt: string;
  commission: { id: string; status: "ACCRUED"; amountVnd: number };
}
export interface EquipmentLookupDto {
  id: string;
  code: string;
  name: string;
  zone: string;
  status: EquipmentStatus;
}
export interface IncidentImageDto {
  id: string;
  mimeType: string;
  sizeBytes: number;
  expiresAt: string;
  contentPath: string;
}
export interface ReportIncidentRequest {
  requestId: string;
  equipmentId: string;
  incidentType: EquipmentIncidentType;
  description?: string;
  imageIds?: string[];
}
export interface SupplementIncidentRequest {
  requestId: string;
  description: string;
  imageIds?: string[];
}
export interface ReportedIncidentDto {
  id: string;
  equipmentId: string;
  equipmentCode: string;
  equipmentName: string;
  incidentType: EquipmentIncidentType | null;
  description: string;
  severity: IncidentSeverity;
  status: IncidentStatus;
  reportedAt: string;
  resolvedAt: string | null;
  resolutionNote: string | null;
  images: IncidentImageDto[];
  supplements: { id: string; description: string; createdAt: string }[];
}
export interface IncidentPageDto {
  items: ReportedIncidentDto[];
  page: number;
  pageSize: number;
  total: number;
}
export type ReportDataStatus = "CURRENT" | "INSUFFICIENT_HISTORY";
export interface ReportMetric<T> {
  value: T | null;
  dataStatus: ReportDataStatus;
  reason: string | null;
}
export interface OperationsReportDto {
  period: {
    from: string;
    to: string;
    bucket: "DAY" | "MONTH" | "YEAR";
    timeZone: "Asia/Ho_Chi_Minh";
  };
  asOf: string;
  provisional: boolean;
  metrics: {
    collectedVnd: ReportMetric<string>;
    refundedVnd: ReportMetric<string>;
    netCollectedVnd: ReportMetric<string>;
    newMembers: ReportMetric<number>;
    firstTimePurchasers: ReportMetric<number>;
    checkIns: ReportMetric<number>;
    ptUtilization: ReportMetric<number>;
    churn: ReportMetric<number>;
    retention: ReportMetric<number>;
  };
  series: {
    bucket: string;
    collectedVnd: string;
    newMembers: number;
    firstTimePurchasers: number;
    checkIns: number;
  }[];
  checkInsByHour: { hour: number; count: number }[];
}
export interface IncidentNoticeDto {
  id: string;
  incidentId: string;
  kind: string;
  status: string;
  attempts: number;
  lastError: string | null;
  createdAt: string;
}

export interface RejectIncidentRequest { requestId: string; reason: string }
export interface CommissionPageDto {
  items: { id: string; appointmentId: string; trainerId: string; trainerCode: string;
    trainerName: string; amountVnd: number; status: string; createdAt: string;
    completedAt: string | null; startsAt: string; endsAt: string }[];
  page: number; pageSize: number; total: number; totalVnd: string;
  period: { from: string; to: string; timeZone: "Asia/Ho_Chi_Minh" };
}
