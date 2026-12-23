export * from "./constants";
export * from "./working-slots";

export type Role = "ADMIN" | "TRAINER" | "MEMBER";
export type Platform = "WEB" | "MOBILE";

export interface CurrentUser {
  id: string;
  displayName: string;
  email: string | null;
  phone: string | null;
  role: Role;
  capabilities?: string[];
}

export interface LoginRequest {
  identifier: string;
  password: string;
  platform: Platform;
  deviceId: string;
  requestId: string;
}

export interface LoginResponse {
  user: CurrentUser;
  expiresAt: string;
  accessToken?: string;
}

export interface ApiErrorBody {
  code: string;
  message: string;
  retryAt?: string;
  fieldErrors?: Record<string, string>;
  memberId?: string;
  existingUserId?: string;
}

export interface PackageDto {
  accessWindow?: "REGULAR" | "OFF_PEAK";
  id: string;
  code: string;
  name: string;
  durationMonths: number;
  price: number;
  grantsGymAccess: boolean;
  ptSessionsIncluded?: number;
  isActive?: boolean;
}

export interface MemberDto {
  id: string;
  memberCode: string;
  displayName: string;
  email: string | null;
  phone: string | null;
  accountStatus: string;
  verifiedAt: Date | string | null;
  version: number;
  latestMembership: {
    code: string;
    packageName: string;
    status: string;
    startsOn: Date | string;
    endsBefore: Date | string;
  } | null;
}

export type AccountStatus =
  "PENDING_VERIFY" | "ACTIVE" | "LOCKED" | "DEACTIVATED";
export interface MemberProfileInput {
  displayName: string;
  dateOfBirth?: string | null;
  gender?: "MALE" | "FEMALE" | "OTHER" | null;
  address?: string | null;
  heightCm?: number | null;
  weightKg?: number | null;
  injuryHistory?: string | null;
}
export interface CreateMemberRequest extends MemberProfileInput {
  email?: string | null;
  phone?: string | null;
  existingUserId?: string;
}
export interface ResetMemberPasswordResponse {
  temporaryPassword: string;
  accountStatus: AccountStatus;
  sessionsRevoked: number;
  message: string;
}
export interface ChangePasswordRequest {
  currentPassword: string;
  newPassword: string;
  confirmPassword: string;
}
export interface ChangePasswordResponse {
  changed: true;
  message: string;
}
export interface MyProfileDto {
  id: string;
  memberCode: string;
  displayName: string;
  email: string | null;
  phone: string | null;
  dateOfBirth: string | null;
  gender: "MALE" | "FEMALE" | "OTHER" | null;
  address: string | null;
  version: number;
}
export interface UpdateMyProfileRequest {
  displayName: string;
  dateOfBirth?: string | null;
  gender?: "MALE" | "FEMALE" | "OTHER" | null;
  address?: string | null;
  version: number;
}
export interface UpdateMemberRequest extends MemberProfileInput {
  version: number;
  phone?: string | null;
}
export interface DeactivateMemberRequest {
  version: number;
  reason: string;
}
export interface MembershipSummary {
  id: string;
  code: string;
  packageName: string;
  status: string;
  startsOn: string;
  endsBefore: string;
  durationMonths?: number;
  ptSessionsRemaining?: number;
}
export interface PackagePurchaseDto extends MembershipSummary {
  registeredAt: string;
  price: number;
  payment: {
    code: string;
    amount: number;
    method: string;
    status: PaymentStatus;
    confirmedAt: string | null;
  } | null;
}
export interface MemberDetailDto extends MemberProfileInput {
  id: string;
  memberCode: string;
  email: string | null;
  phone: string | null;
  accountStatus: AccountStatus;
  verifiedAt: string | null;
  version: number;
  memberships: MembershipSummary[];
  purchaseHistory: PackagePurchaseDto[];
  createdAt: string;
  totalSpent: number;
  /** Returned once when Admin creates a brand-new member account; omitted on subsequent reads/updates. */
  temporaryPassword?: string;
}
export interface MemberOverviewDto {
  total: number;
  active: number;
  pendingVerification: number;
  unavailable: number;
}
export interface MemberPage {
  items: MemberDto[];
  total: number;
  page: number;
  pageSize: number;
}

export const VN_PHONE_REGEX = /^0[35789]\d{8}$/;
export const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const STRONG_PASSWORD_REGEX =
  /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9])[\s\S]{8,128}$/;

export function normalizeVnPhone(value: string): string {
  const compact = value.trim().replace(/[\s.-]/g, "");
  return compact.startsWith("+84") ? `0${compact.slice(3)}` : compact;
}

export interface RegisterRequest {
  displayName: string;
  phone: string;
  email?: string;
  password: string;
  confirmPassword: string;
}
export interface RegisterResponse {
  registered: true;
  phone: string;
  email: string | null;
  displayName: string;
  message: string;
}

export interface CheckInMember {
  id: string;
  memberCode: string;
  displayName: string;
}
export interface CheckInPackage {
  id: string;
  name: string;
  startsOn: string;
  endsBefore: string;
}
export interface CheckInResult {
  requestId: string;
  accepted: boolean;
  code: string;
  message: string;
  serverNow: string;
  member?: CheckInMember;
  membership?: CheckInPackage;
  checkedInAt?: string;
  retryAt?: string;
}
export interface CheckInQrDto {
  id: string;
  payload: string;
  manualCode?: string;
  manualExpiresAt?: string;
  serverNow: string;
  expiresAt: string;
  member: CheckInMember;
  membership: CheckInPackage;
}
export interface CheckInQrStatus {
  serverNow: string;
  result: CheckInResult | null;
}
export interface RegisterScannerRequest {
  deviceId: string;
  label: string;
}
export interface ScanCheckInRequest {
  scannerId: string;
  requestId: string;
  payload: string;
}
export interface CheckInScannerDto {
  id: string;
  label: string;
}

export interface PurchaseOptionsDto {
  serverDate?: string;
  member: {
    id: string;
    memberCode: string;
    displayName: string;
    accountStatus: string;
    verified: boolean;
  };
  packages: PackageDto[];
  suggestedStartsOn: string;
  pendingPayments: { id: string; code: string }[];
}
export interface RegisterMembershipRequest {
  requestId: string;
  packageId: string;
  startsOn: string;
  expectedPrice: number;
}

// ===== UC15 — Thanh toán gói tập (SAD 4.4, UCSpec 3.5.1) =====

export type PaymentStatus = "PENDING" | "CONFIRMED" | "CANCELLED" | "FAILED";
export type PaymentMethod = "CASH" | "BANK_TRANSFER" | "VNPAY";
/** Phương thức Admin được chọn khi thu tại quầy. */
export type CounterPaymentMethod = "CASH" | "BANK_TRANSFER";
/** NEEDS_REVIEW: đã thu tiền nhưng chưa cấp được quyền lợi; NONE: đã đối soát, quyết định không cấp. */
export type BenefitStatus = "GRANTED" | "NEEDS_REVIEW" | "NONE";
/** MISMATCHED: cần Admin đối soát; RECONCILED: đã xử lý. */
export type ReconciliationStatus = "NONE" | "MISMATCHED" | "RECONCILED";
export type InvoiceStatus = "ISSUED" | "FAILED";

export interface InvoiceReceiptDto {
  buyerName: string;
  memberCode: string;
  packageName: string;
  period: string;
  amount: number;
  method: string;
  paidAt: string;
  cashier: string | null;
  paymentCode: string;
}
export interface InvoiceDto {
  id: string;
  /** INV-YYYYMMDD-NNNN; null khi phát hành lỗi. */
  code: string | null;
  status: InvoiceStatus;
  issuedAt: string | null;
  errorMessage: string | null;
  /** Chế độ SIMULATED: biên lai dựng từ dữ liệu giao dịch, không có file PDF. */
  pdfUrl: string | null;
  receipt: InvoiceReceiptDto | null;
}

export interface PaymentDetailDto {
  id: string;
  code: string;
  status: PaymentStatus;
  amount: number;
  method: string;
  createdAt: string;
  confirmedAt: string | null;
  confirmedBy: string | null;
  isTest: boolean;
  benefitStatus: BenefitStatus;
  reconciliationStatus: ReconciliationStatus;
  transferReference: string | null;
  /** Hạn của URL VNPay đang mở; null khi chưa có hoặc đã chốt. */
  onlineExpiresAt: string | null;
  invoice: InvoiceDto | null;
  member: {
    id: string;
    memberCode: string;
    displayName: string;
    accountStatus: string;
  };
  membership: {
    id: string;
    code: string;
    packageName: string;
    status: string;
    startsOn: string;
    endsBefore: string;
    accessWindow: string;
    grantsGymAccess: boolean;
  };
}
export interface PaymentPageDto {
  items: PaymentDetailDto[];
  total: number;
  page: number;
  pageSize: number;
}
export interface ConfirmPaymentRequest {
  idempotencyKey: string;
  amount: number;
  /** Mặc định CASH. */
  method?: CounterPaymentMethod;
  /** Tham chiếu chuyển khoản tại quầy (tối đa 100 ký tự). */
  reference?: string;
}
export type VNPayReturnTarget = "WEB" | "MOBILE";
export interface CreateVNPayUrlRequest {
  returnTarget?: VNPayReturnTarget;
}
export interface CreateVNPayUrlResponse {
  simulationAllowed?: boolean;
  paymentId: string;
  paymentCode: string;
  paymentUrl: string;
  returnUrl?: string;
  txnRef: string;
  amount: number;
  expiresAt: string;
  /** SIMULATED: chưa có tài khoản sandbox, dùng giả lập IPN đã ký để thử luồng. */
  mode: "SANDBOX" | "SIMULATED";
}
export interface SimulateVNPayRequest {
  result: "SUCCESS" | "FAILED" | "BAD_SIGNATURE";
}
export interface ReconcilePaymentRequest {
  /** GRANT: cấp lại quyền lợi gói; DISMISS: đã xử lý ngoài hệ thống (ví dụ hoàn tiền). */
  action: "GRANT" | "DISMISS";
  note?: string;
}
/** Khoản thanh toán của chính hội viên (mobile). */
export interface MyPaymentDto {
  id: string;
  code: string;
  status: PaymentStatus;
  amount: number;
  method: string;
  createdAt: string;
  confirmedAt: string | null;
  onlineExpiresAt: string | null;
  packageName: string;
  membershipStatus: string;
  startsOn: string;
  endsBefore: string;
  benefitStatus: BenefitStatus;
  invoice: InvoiceDto | null;
}

export interface DashboardDto {
  range: "7d" | "30d" | "month";
  newMembers: number;
  checkInSeries: { date: string; count: number }[];
  day: string;
  activeMembers: number;
  pendingMembers: number;
  checkInsToday: number;
  revenueToday: number;
  confirmedPaymentsToday: number;
  recentPayments: PaymentDetailDto[];
}

export interface MyCheckInSummaryDto {
  serverTime: string;
  sessionsThisMonth: number;
  week: { date: string; count: number }[];
}

// ===== UC13 — Nhật ký tập luyện (SAD 4.9, UCSpec 3.4.4) =====

/** W = khởi động, R = hiệp chính, D = drop set, F = tới ngưỡng thất bại. */
export type WorkoutSetType = "W" | "R" | "D" | "F";
export const WORKOUT_SET_TYPES: readonly WorkoutSetType[] = [
  "W",
  "R",
  "D",
  "F",
];
export const WORKOUT_LIMITS = {
  repsMax: 500,
  weightKgMax: 1000,
  exercisesMax: 30,
  setsPerExerciseMax: 50,
  titleMax: 120,
  exerciseNameMax: 80,
  notesMax: 1000,
  durationMinutesMax: 600,
} as const;

/**
 * BR02/BR03 — Epley 1RM. Only working sets (R) with external load count;
 * W, D, F and bodyweight sets return null so they never affect records.
 */
export function calculateEpley1RM(
  setType: WorkoutSetType,
  weightKg: number,
  reps: number,
): number | null {
  if (setType !== "R" || !(weightKg > 0) || !(reps >= 1)) return null;
  if (reps === 1) return weightKg;
  return Math.round(weightKg * (1 + reps / 30) * 100) / 100;
}

export interface WorkoutSetInput {
  setType: WorkoutSetType;
  reps: number;
  weightKg: number;
}
export type WorkoutSessionStatus = "IN_PROGRESS" | "COMPLETED";

export interface WorkoutExerciseInput {
  exerciseId?: string | null;
  exerciseName: string;
  isCompleted?: boolean;
  sets: WorkoutSetInput[];
}
export interface CreateWorkoutSessionRequest {
  title: string;
  /** YYYY-MM-DD, local gym date; not in the future. */
  performedOn: string;
  /** Optional ISO UTC timestamp for exact 48h/72h recovery calculation (UC14). */
  performedAt?: string | null;
  status?: WorkoutSessionStatus;
  durationMinutes?: number | null;
  notes?: string | null;
  exercises: WorkoutExerciseInput[];
}
export type UpdateWorkoutSessionRequest = CreateWorkoutSessionRequest;

export interface WorkoutSetDto {
  id: string;
  setNumber: number;
  setType: WorkoutSetType;
  reps: number;
  weightKg: number;
  volume: number;
  estimated1RM: number | null;
  isPR: boolean;
}
export interface WorkoutExerciseDto {
  id: string;
  exerciseId: string | null;
  exerciseName: string;
  orderIndex: number;
  isCompleted: boolean;
  sets: WorkoutSetDto[];
}
export interface WorkoutSessionDto {
  id: string;
  title: string;
  performedOn: string;
  performedAt: string | null;
  status: WorkoutSessionStatus;
  durationMinutes: number | null;
  notes: string | null;
  totalVolume: number;
  createdAt: string;
  updatedAt: string;
  exercises: WorkoutExerciseDto[];
  /** Records this session currently holds as a new PR (isPR = true). */
  newRecords: { exerciseName: string; oneRepMax: number }[];
}
export interface WorkoutMonthStatsDto {
  /** YYYY-MM in Asia/Ho_Chi_Minh. */
  month: string;
  sessionsThisMonth: number;
  totalMinutesThisMonth: number;
  totalVolumeThisMonth: number;
  /** Consecutive training days ending today (or yesterday). */
  currentStreakDays: number;
}
export interface WorkoutHistoryResponse {
  items: WorkoutSessionDto[];
  total: number;
  page: number;
  pageSize: number;
  stats: WorkoutMonthStatsDto;
}
export interface PersonalRecordDto {
  exerciseName: string;
  oneRepMax: number;
  weightKg: number;
  reps: number;
  achievedOn: string;
  sessionId: string | null;
  /** BR04: first-ever best for the exercise, not yet beaten. */
  isBaseline: boolean;
  /** True once a later session beat the baseline. */
  isPR: boolean;
  updatedAt: string;
}

export type FreezeStatus = "ACTIVE" | "ENDED";

export interface FreezePeriodDto {
  id: string;
  membershipId: string;
  startsOn: string;
  endsBefore: string;
  days: number;
  reason: string;
  status: FreezeStatus;
  endedAt: string | null;
  createdAt: string;
}

export interface CreatePackageRequest {
  code: string;
  name: string;
  durationMonths: 1 | 3 | 6 | 12;
  price: number;
  accessWindow?: "REGULAR" | "OFF_PEAK";
  grantsGymAccess?: boolean;
  ptSessionsIncluded?: number;
  isActive?: boolean;
}

export interface UpdatePackageRequest {
  name?: string;
  durationMonths?: 1 | 3 | 6 | 12;
  price?: number;
  accessWindow?: "REGULAR" | "OFF_PEAK";
  grantsGymAccess?: boolean;
  ptSessionsIncluded?: number;
  isActive?: boolean;
}

export interface FreezeMembershipRequest {
  days: number;
  reason: string;
  startsOn?: string;
}

export interface FreezeMembershipResponse {
  membership: MembershipSummary & {
    durationMonths: number;
    ptSessionsRemaining: number;
    frozenDaysUsed: number;
    freezePeriods: FreezePeriodDto[];
  };
  shiftedScheduledMembership: MembershipSummary | null;
}

export interface MyMembershipDetailDto {
  hasProfile: boolean;
  memberCode: string | null;
  activeMembership:
    | (MembershipSummary & {
        durationMonths: number;
        accessWindow: "REGULAR" | "OFF_PEAK";
        grantsGymAccess: boolean;
        ptSessionsSnapshot: number;
        ptSessionsRemaining: number;
        frozenDaysUsed: number;
        freezePeriods: FreezePeriodDto[];
      })
    | null;
  scheduledMembership:
    | (MembershipSummary & {
        durationMonths: number;
        accessWindow: "REGULAR" | "OFF_PEAK";
        grantsGymAccess: boolean;
        ptSessionsSnapshot: number;
        ptSessionsRemaining: number;
      })
    | null;
  recentMemberships: (MembershipSummary & {
    durationMonths: number;
    price: number;
  })[];
}

export type EquipmentCategory =
  "CARDIO" | "STRENGTH" | "FREE_WEIGHT" | "FUNCTIONAL";

export type EquipmentStatus = "OPERATIONAL" | "OUT_OF_ORDER" | "RETIRED";

export type IncidentSeverity = "LOW" | "MEDIUM" | "HIGH";

export type IncidentStatus = "OPEN" | "RESOLVED" | "REJECTED";

export interface EquipmentIncidentDto {
  id: string;
  equipmentId: string;
  description: string;
  severity: IncidentSeverity;
  status: IncidentStatus;
  resolutionNote: string | null;
  reportedBy: string | null;
  resolvedBy: string | null;
  reportedAt: string;
  resolvedAt: string | null;
}

export interface EquipmentHistoryDto {
  id: string;
  equipmentId: string;
  action: string;
  fromStatus: EquipmentStatus | null;
  toStatus: EquipmentStatus;
  note: string | null;
  actorName: string | null;
  createdAt: string;
}

export interface EquipmentDto {
  id: string;
  code: string;
  name: string;
  category: EquipmentCategory;
  zone: string;
  status: EquipmentStatus;
  qrCodePayload: string;
  purchasedAt: string | null;
  warrantyUntil: string | null;
  notes: string | null;
  openIncident: EquipmentIncidentDto | null;
  createdAt: string;
  updatedAt: string;
}

export interface EquipmentOverviewDto {
  total: number;
  operational: number;
  outOfOrder: number;
  retired: number;
}

export interface EquipmentPageDto {
  page?: number;
  pageSize?: number;
  total?: number;
  items: EquipmentDto[];
  overview: EquipmentOverviewDto;
  zones: string[];
}

export interface EquipmentDetailDto extends EquipmentDto {
  incidents: EquipmentIncidentDto[];
  history: EquipmentHistoryDto[];
}

export interface CreateEquipmentRequest {
  name: string;
  category: EquipmentCategory;
  zone: string;
  purchasedAt?: string | null;
  warrantyUntil?: string | null;
  notes?: string | null;
}

export interface UpdateEquipmentRequest {
  name?: string;
  zone?: string;
  purchasedAt?: string | null;
  warrantyUntil?: string | null;
  notes?: string | null;
}

export interface CreateIncidentRequest {
  description: string;
  severity?: IncidentSeverity;
}

export interface ResolveMaintenanceRequest {
  resolutionNote: string;
  nextStatus?: "OPERATIONAL" | "RETIRED";
}

export interface RetireEquipmentRequest {
  reason?: string | null;
}

export type TrainerWorkStatus = "ACTIVE" | "ON_LEAVE";

export interface TrainerSummaryDto {
  nextAvailableSlots?: {
    id: string;
    workDate: string;
    startTime: string;
    endTime: string;
  }[];
  workStatus: TrainerWorkStatus;
  id: string;
  userId: string;
  trainerCode: string;
  displayName: string;
  email: string | null;
  phone: string | null;
  accountStatus: AccountStatus;
  avatarUrl: string | null;
  specialties: string[];
  experienceYears: number;
  certificationCount: number;
}

export interface TrainerListResponse {
  items: TrainerSummaryDto[];
}

export interface TrainerCertificationDto {
  id: string;
  name: string;
  issuer: string;
  issuedAt: string;
  credentialUrl: string | null;
}

export interface TrainerProfileDto extends TrainerSummaryDto {
  bio: string;
  version: number;
  certifications: TrainerCertificationDto[];
}

export interface UpdateTrainerProfileRequest {
  workStatus?: TrainerWorkStatus;
  bio: string;
  specialties: string[];
  experienceYears: number;
  avatarUrl?: string | null;
  version: number;
}

export interface CreateCertificationRequest {
  name: string;
  issuer: string;
  issuedAt: string;
  credentialUrl?: string | null;
  version: number;
}

// ===== UC16 - Thông báo nhắc lịch / nhắc hạn gói tập =====
export type NotificationType = "PT_REMINDER" | "PACKAGE_EXPIRY";
export type ReminderType =
  | "PT_REMINDER_24H"
  | "PT_REMINDER_2H"
  | "PACKAGE_EXPIRY_7D"
  | "PACKAGE_EXPIRY_3D";
// Màn hình mở khi bấm vào thông báo (điều hướng ngữ cảnh).
export type NotificationTargetScreen = "PT_APPOINTMENTS" | "MY_PACKAGE";
export interface NotificationDto {
  id: string;
  type: NotificationType;
  title: string;
  body: string;
  targetScreen: NotificationTargetScreen;
  sourceId: string | null;
  isRead: boolean;
  readAt: string | null;
  createdAt: string;
}
export interface NotificationListResponse {
  items: NotificationDto[];
  // Số thông báo chưa đọc của người dùng, không phụ thuộc bộ lọc đang chọn.
  unreadCount: number;
  total: number;
  page: number;
  pageSize: number;
}
export interface NotificationReadResponse {
  notification: NotificationDto;
  unreadCount: number;
}
export interface MarkAllReadResponse {
  updated: number;
  unreadCount: number;
}
export interface RegisterPushDeviceRequest {
  deviceId: string;
  platform: Platform;
  pushToken: string;
  enabled?: boolean;
}
export interface PushDeviceDto {
  id: string;
  deviceId: string;
  platform: Platform;
  enabled: boolean;
}
export interface DispatchDueRequest {
  // Chỉ dùng để chạy thử: coi như "bây giờ" là thời điểm này.
  now?: string;
  // Chỉ dùng để chạy thử: ép PushAdapter báo lỗi (E1).
  simulatePushFailure?: boolean;
}
export interface DispatchDueResult {
  due: number;
  sent: number;
  cancelled: number;
  skipped: number;
  deferred: number;
  pushSent: number;
  pushFailed: number;
}

// ===== UC08 - Dat lich hen PT 1-1 =====
export type AppointmentStatus =
  | "CONFIRMED"
  | "CANCELLED_BY_MEMBER"
  | "CANCELLED_BY_PT"
  | "NO_SHOW"
  | "COMPLETED";

export type PtSessionState = "HELD" | "CONSUMED" | "REFUNDED";

export type PtSessionOutcome =
  "REFUND" | "CONSUME" | "REFUND_WITH_COMPENSATION";

export interface AppointmentDto {
  id: string;
  code: string;
  status: AppointmentStatus;
  ptSessionState: PtSessionState;
  slotId: string;
  workDate: string;
  startTime: string;
  endTime: string;
  trainer: { id: string; displayName: string; trainerCode: string };
  member: { id: string; displayName: string; memberCode: string };
  cancelReason: string | null;
  cancelledAt: string | null;
  compensationGranted: boolean;
  createdAt: string;
}

export interface BookAppointmentRequest {
  slotId: string;
  // Chi ADMIN moi can truyen: dat ho hoi vien tai quay.
  memberId?: string;
}

export interface AppointmentPreviewDto {
  membership: {
    id: string;
    packageName: string;
    ptSessionsRemaining: number;
    endsBefore: string;
  };
}

export interface CancelAppointmentRequest {
  // Bat buoc khi PT huy; hoi vien co the bo trong.
  reason?: string;
}

export interface AppointmentPageDto {
  items: AppointmentDto[];
  total: number;
  page?: number;
  pageSize?: number;
  // Chi co trong GET /api/appointments/my: so buoi PT khai dung con lai.
  ptAvailable?: number;
}

export interface AppointmentActionResponse {
  appointment: AppointmentDto;
  ptSessionOutcome: PtSessionOutcome | null;
  ptAvailable: number;
}
export interface AutoNoShowRequest {
  graceMinutes?: number;
  dryRun?: boolean;
}
export interface AutoNoShowResponse {
  updatedCount: number;
  appointmentIds: string[];
  skippedWithCheckIn: string[];
  dryRun: boolean;
}
export * from "./pa5";

// ===== UC12 — Thư viện bài tập chuẩn hóa =====
export type ExerciseStatus = "ACTIVE" | "ARCHIVED";

export type MuscleGroupCode =
  | "CHEST"
  | "BACK"
  | "SHOULDERS"
  | "BICEPS"
  | "TRICEPS"
  | "QUADS"
  | "HAMSTRINGS"
  | "GLUTES"
  | "CALVES"
  | "CORE"
  | "FULL_BODY";

export type MovementPatternCode =
  | "PUSH"
  | "PULL"
  | "HINGE"
  | "SQUAT"
  | "LUNGE"
  | "CARRY"
  | "CORE"
  | "CARDIO";

export type ExerciseEquipmentCode =
  | "BODYWEIGHT"
  | "BARBELL"
  | "DUMBBELL"
  | "KETTLEBELL"
  | "CABLE"
  | "MACHINE"
  | "BENCH"
  | "CARDIO_MACHINE"
  | "OTHER";

export type ExerciseEquipmentAvailabilityState =
  | "AVAILABLE"
  | "UNAVAILABLE"
  | "UNKNOWN";

export interface ExerciseMediaDto {
  id: string;
  type: "VIDEO" | "GIF" | "IMAGE";
  url: string;
  thumbnailUrl: string | null;
}

export interface ExerciseEquipmentInstanceDto {
  id: string;
  code: string;
  name: string;
  zone: string;
  status: EquipmentStatus;
}

export interface ExerciseSummaryDto {
  id: string;
  code: string;
  name: string;
  status: ExerciseStatus;
  primaryMuscle: MuscleGroupCode;
  secondaryMuscles: MuscleGroupCode[];
  movementPattern: MovementPatternCode;
  equipmentCode: ExerciseEquipmentCode;
  equipmentState: ExerciseEquipmentAvailabilityState;
  thumbnailUrl: string | null;
}

export interface ExerciseEquipmentStatusDto {
  equipmentCode: ExerciseEquipmentCode;
  equipmentState: ExerciseEquipmentAvailabilityState;
  operationalCount: number | null;
  asOf: string;
  note: string;
  instances?: ExerciseEquipmentInstanceDto[];
}

export interface ExerciseDetailDto extends ExerciseSummaryDto {
  instructions: string[];
  safetyNotes: string[];
  commonMistakes: string[];
  media: ExerciseMediaDto[];
  equipmentStatus: ExerciseEquipmentStatusDto;
}

export interface ExercisePageDto {
  items: ExerciseSummaryDto[];
  total: number;
  page: number;
  pageSize: number;
}

export interface ExerciseFilterOptionsDto {
  muscleGroups: { code: MuscleGroupCode; label: string }[];
  movementPatterns: { code: MovementPatternCode; label: string }[];
  equipmentCodes: { code: ExerciseEquipmentCode; label: string }[];
}

export interface ExerciseHistorySessionDto {
  sessionId: string;
  sessionTitle: string;
  performedOn: string;
  performedAt: string | null;
  exerciseName: string;
  sets: WorkoutSetDto[];
}

// ===== UC14 — Tiến độ, PR và phục hồi =====
export type ProgressFreshness = "CURRENT" | "STALE" | "NO_DATA";
export type MuscleRecoveryStatus = "RED" | "YELLOW" | "GREEN" | "NO_DATA";
export type TimestampSource = "EXACT_TIMESTAMP" | "DATE_ONLY" | "NONE";

export interface ProgressExercisePointDto {
  sessionId: string;
  performedOn: string;
  performedAt: string | null;
  best1RM: number | null;
  totalVolume: number;
  isPR: boolean;
  isBaseline: boolean;
}

export interface ProgressExerciseSeriesDto {
  exerciseId: string;
  exerciseName: string;
  primaryMuscle: MuscleGroupCode;
  currentRecord: {
    oneRepMax: number;
    weightKg: number;
    reps: number;
    achievedOn: string;
    isBaseline: boolean;
    isPR: boolean;
  } | null;
  points: ProgressExercisePointDto[];
}

export interface MuscleRecoveryDto {
  muscleGroup: MuscleGroupCode;
  status: MuscleRecoveryStatus;
  hardSetsLast72h: number;
  hoursSinceLastHardSet: number | null;
  lastTrainedAt: string | null;
  freshness: ProgressFreshness;
  timestampSource: TimestampSource;
}

export type ActivityLevel =
  | "SEDENTARY"
  | "LIGHT"
  | "MODERATE"
  | "ACTIVE"
  | "VERY_ACTIVE";

export type MemberGender = "MALE" | "FEMALE" | "OTHER";

export interface BodyMetricsDto {
  heightCm: number | null;
  weightKg: number | null;
  activityLevel: ActivityLevel | null;
  measuredAt: string | null;
  dateOfBirth?: string | null;
  gender?: MemberGender | null;
  bmi: number | null;
  bmiCategory: string | null;
  bmr: number | null;
  tdee: number | null;
  bmrUnavailableReason?: string | null;
  missingInputs: string[];
}

export interface UpdateBodyMetricsRequest {
  requestId: string;
  heightCm: number;
  weightKg: number;
  activityLevel: ActivityLevel;
  dateOfBirth?: string;
  gender?: MemberGender;
}

export interface ProgressSummaryResponseDto {
  from: string;
  to: string;
  asOf: string;
  freshness: ProgressFreshness;
  hasUnmappedWorkouts: boolean;
  exerciseSeries: ProgressExerciseSeriesDto[];
  recoveryHeatmap: MuscleRecoveryDto[];
  bodyMetrics?: BodyMetricsDto | null;
}

// ===== UC18 — Kế hoạch tập cá nhân hóa bằng AI =====
export type TrainingGoal = "MUSCLE_GAIN" | "FAT_LOSS" | "FITNESS";
export type WeekdayCode = "MON" | "TUE" | "WED" | "THU" | "FRI" | "SAT" | "SUN";
export type HealthDisclosureStatus = "ANSWERED_NONE" | "HAS_LIMITATIONS" | "NOT_ANSWERED";
export type HealthLimitationCode =
  | "KNEE_PAIN"
  | "LOWER_BACK_PAIN"
  | "SHOULDER_PAIN"
  | "WRIST_PAIN"
  | "HYPERTENSION"
  | "CARDIO_RESTRICTION"
  | "POST_SURGERY";

export interface TrainingPlanPreviewRequest {
  requestId: string;
  goal: TrainingGoal;
  daysPerWeek: number;
  availableDays: WeekdayCode[];
  sessionMinutes: 45 | 60;
  equipmentCodes: ExerciseEquipmentCode[];
  healthDisclosure: {
    status: HealthDisclosureStatus;
    limitationCodes?: HealthLimitationCode[];
  };
}

export interface TrainingPlanDayExerciseDto {
  exerciseId: string;
  exerciseName: string;
  primaryMuscle: MuscleGroupCode;
  equipmentCode: ExerciseEquipmentCode;
  sets: number;
  reps: string;
  restSeconds: number;
  notes?: string;
}

export interface TrainingPlanDayDto {
  dayOfWeek: WeekdayCode;
  focus: string;
  estimatedMinutes: number;
  exercises: TrainingPlanDayExerciseDto[];
}

export type TrainingPlanDraftStatus = "READY" | "APPLIED" | "EXPIRED";

export interface TrainingPlanDraftDto {
  draftId: string;
  version: number;
  status: TrainingPlanDraftStatus;
  goal: TrainingGoal;
  daysPerWeek: number;
  availableDays: WeekdayCode[];
  sessionMinutes: 45 | 60;
  equipmentCodes: ExerciseEquipmentCode[];
  healthDisclosure: {
    status: HealthDisclosureStatus;
    limitationCodes: HealthLimitationCode[];
  };
  days: TrainingPlanDayDto[];
  validationWarnings: string[];
  generatedAt: string;
  expiresAt: string;
}

export interface ApplyTrainingPlanRequest {
  requestId: string;
  expectedVersion: number;
}

export interface TrainingPlanDto {
  id: string;
  draftId: string;
  version: number;
  goal: TrainingGoal;
  daysPerWeek: number;
  availableDays: WeekdayCode[];
  sessionMinutes: 45 | 60;
  healthDisclosure?: {
    status: HealthDisclosureStatus;
    limitationCodes: HealthLimitationCode[];
  };
  days: TrainingPlanDayDto[];
  validationWarnings: string[];
  appliedAt: string;
}

export interface CurrentTrainingPlanResponse {
  plan: TrainingPlanDto | null;
}

// ===== UC19 — Trợ lý tập luyện & đổi bài =====
export interface AiChatRequest {
  requestId: string;
  conversationId?: string | null;
  message: string;
}

export interface AiChatResponse {
  conversationId: string;
  answer: string;
  safetyNotice: string | null;
  referencedExerciseIds: string[];
  generatedAt: string;
}

export type AiMessageRole = "USER" | "ASSISTANT";

export interface AiMessageDto {
  id: string;
  role: AiMessageRole;
  content: string;
  safetyNotice: string | null;
  referencedExerciseIds: string[];
  createdAt: string;
}

export interface AiConversationDto {
  conversationId: string;
  expiresAt: string;
  createdAt: string;
  messages: AiMessageDto[];
}

export interface MyAiConversationsResponse {
  conversation: AiConversationDto | null;
}

export type SwapReason =
  | "EQUIPMENT_OCCUPIED"
  | "EQUIPMENT_BROKEN"
  | "DISCOMFORT"
  | "PREFERENCE";

export interface SwapSuggestionsRequest {
  requestId: string;
  workoutSessionId: string;
  workoutExerciseId: string;
  reason: SwapReason;
  occupiedEquipmentIds?: string[];
  discomfortReported?: boolean;
  limitationCodes?: HealthLimitationCode[];
}

export interface SwapSuggestionOptionDto {
  exerciseId: string;
  exerciseName: string;
  primaryMuscle: MuscleGroupCode;
  movementPattern: MovementPatternCode;
  equipmentCode: ExerciseEquipmentCode;
  rationale: string;
  equipmentAvailabilityNote: string;
}

export interface SwapSuggestionsResponse {
  suggestionId: string;
  workoutSessionId: string;
  workoutExerciseId: string;
  expiresAt: string;
  options: SwapSuggestionOptionDto[];
}

export interface ReplaceWorkoutExerciseRequest {
  requestId: string;
  suggestionId: string;
  replacementExerciseId: string;
  expectedSessionUpdatedAt: string;
}

export interface ReplaceWorkoutExerciseResponse {
  session: WorkoutSessionDto;
  replacedWorkoutExerciseId: string;
  previousExerciseName: string;
  newExerciseId: string;
  newExerciseName: string;
}

export type Pa5ErrorCode =
  | "VALIDATION_ERROR"
  | "ROLE_FORBIDDEN"
  | "FORBIDDEN"
  | "MEMBER_PROFILE_NOT_FOUND"
  | "EXERCISE_NOT_FOUND"
  | "WORKOUT_NOT_FOUND"
  | "WORKOUT_EXERCISE_NOT_FOUND"
  | "DRAFT_NOT_FOUND"
  | "DRAFT_EXPIRED"
  | "DRAFT_ALREADY_APPLIED"
  | "DRAFT_VERSION_CONFLICT"
  | "CONVERSATION_NOT_FOUND"
  | "CONVERSATION_EXPIRED"
  | "SUGGESTION_NOT_FOUND"
  | "SUGGESTION_EXPIRED"
  | "SUGGESTION_MISMATCH"
  | "SUGGESTION_ALREADY_CONSUMED"
  | "SESSION_NOT_MODIFIABLE"
  | "SESSION_CHANGED"
  | "EXERCISE_ALREADY_COMPLETED"
  | "DUPLICATE_EXERCISE_IN_SESSION"
  | "IDEMPOTENCY_KEY_REUSED"
  | "AI_UNAVAILABLE"
  | "AI_RATE_LIMITED"
  | "AI_OUTPUT_REJECTED"
  | "SAFETY_REVIEW_REQUIRED"
  | "NO_SAFE_ALTERNATIVE";
