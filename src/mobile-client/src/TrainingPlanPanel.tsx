import React, { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { randomUUID } from "expo-crypto";
import type {
  ApplyTrainingPlanRequest,
  ExerciseEquipmentCode,
  ExerciseFilterOptionsDto,
  HealthDisclosureStatus,
  HealthLimitationCode,
  TrainingGoal,
  TrainingPlanDayDto,
  TrainingPlanDraftDto,
  TrainingPlanDto,
  TrainingPlanPreviewRequest,
  WeekdayCode,
} from "@fithub/contracts";
import { MobileApiError } from "./api";
import {
  applyPlan,
  currentPlan,
  planCatalog,
  previewPlan,
  type PlanConnection,
} from "./trainingPlanApi";
import {
  disclosures,
  goals,
  limitations,
  weekdays,
} from "./trainingPlanLabels";
import { C } from "./theme";

function Action({
  label,
  onPress,
  secondary,
  disabled,
}: {
  label: string;
  onPress: () => void;
  secondary?: boolean;
  disabled?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        s.button,
        secondary ? s.neutral : s.primary,
        (pressed || disabled) && s.dim,
      ]}
    >
      <Text style={secondary ? s.lightLabel : s.darkLabel}>{label}</Text>
    </Pressable>
  );
}

function Choices<T extends string | number>({
  title,
  choices,
  selected,
  change,
  error,
}: {
  title: string;
  choices: { code: T; label: string }[];
  selected: T[];
  change: (value: T) => void;
  error?: string;
}) {
  return (
    <View style={s.field}>
      <Text style={s.heading}>{title}</Text>
      <View style={s.row}>
        {choices.map(({ code: value, label }) => {
          const active = selected.includes(value);
          return (
            <Pressable
              key={value}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
              onPress={() => change(value)}
              style={[s.button, active ? s.primary : s.neutral]}
            >
              <Text style={active ? s.darkLabel : s.lightLabel}>{label}</Text>
            </Pressable>
          );
        })}
      </View>
      {error && (
        <Text style={s.error} accessibilityRole="alert">
          {error}
        </Text>
      )}
    </View>
  );
}
function options<T extends string>(labels: Record<T, string>) {
  return (Object.keys(labels) as T[]).map((code) => ({
    code,
    label: labels[code],
  }));
}

function toggle<T>(values: T[], value: T) {
  return values.includes(value)
    ? values.filter((v) => v !== value)
    : [...values, value];
}

function PlanDays({
  plan,
  catalog,
  onStartDay,
}: {
  plan: TrainingPlanDraftDto | TrainingPlanDto;
  catalog?: ExerciseFilterOptionsDto;
  onStartDay?: (day: TrainingPlanDayDto) => void;
}) {
  return (
    <>
      <Text style={s.heading}>
        {goals[plan.goal]} · {plan.daysPerWeek} buổi/tuần
      </Text>
      <Text style={s.muted}>
        {plan.sessionMinutes} phút/buổi · Dự kiến{" "}
        {plan.days.reduce((sum, day) => sum + day.estimatedMinutes, 0)}{" "}
        phút/tuần
      </Text>
      {plan.validationWarnings.length > 0 && (
        <View style={s.card}>
          <Text style={s.warning}>Lưu ý từ bước kiểm định</Text>
          {plan.validationWarnings.map((warning, i) => (
            <Text key={i} style={s.body}>
              {warning}
            </Text>
          ))}
        </View>
      )}
      {plan.days.map((day) => (
        <View key={day.dayOfWeek} style={s.card}>
          <Text style={s.heading}>
            {weekdays[day.dayOfWeek]} · {day.focus}
          </Text>
          <Text style={s.muted}>{day.estimatedMinutes} phút dự kiến</Text>
          {onStartDay && day.exercises.length > 0 && (
            <Action label="Tập theo ngày này" onPress={() => onStartDay(day)} />
          )}
          {day.exercises.map((ex) => (
            <View key={ex.exerciseId} style={s.exercise}>
              <Text style={s.heading}>{ex.exerciseName}</Text>
              <Text style={s.muted}>
                {catalog?.muscleGroups.find((m) => m.code === ex.primaryMuscle)
                  ?.label ?? ex.primaryMuscle}{" "}
                ·{" "}
                {catalog?.equipmentCodes.find(
                  (e) => e.code === ex.equipmentCode,
                )?.label ?? ex.equipmentCode}
              </Text>
              <Text style={s.body}>
                {ex.sets} hiệp × {ex.reps} · Nghỉ {ex.restSeconds} giây
              </Text>
              {!!ex.notes && <Text style={s.body}>{ex.notes}</Text>}
            </View>
          ))}
        </View>
      ))}
    </>
  );
}

const trainingDays = ([2, 3, 4, 5, 6] as const).map((code) => ({
  code,
  label: code + " buổi",
}));
const durations = ([45, 60] as const).map((code) => ({
  code,
  label: code + " phút",
}));
const dateTime = (iso: string) =>
  new Date(iso).toLocaleString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh" });
const errorText = (e: unknown) =>
  e instanceof MobileApiError
    ? e.message
    : "Chưa tải được dữ liệu. Vui lòng thử lại.";
type Step = "current" | "survey" | "review" | "draft" | "confirm";

export function TrainingPlanPanel({
  baseUrl,
  token,
  onStepChange,
  onStartDay,
}: PlanConnection & {
  onStepChange: () => void;
  /** UC13: mở nhật ký tập với các bài của ngày này. */
  onStartDay?: (day: TrainingPlanDayDto) => void;
}) {
  const conn = { baseUrl, token };
  const [step, setStep] = useState<Step>("current");
  useEffect(onStepChange, [onStepChange, step]);
  const [current, setCurrent] = useState<TrainingPlanDto | null>();
  const [catalog, setCatalog] = useState<ExerciseFilterOptionsDto>();
  const [catalogError, setCatalogError] = useState("");
  const [catalogAttempt, setCatalogAttempt] = useState(0);
  useEffect(() => {
    let active = true;
    setCatalogError("");
    planCatalog({ baseUrl, token })
      .then((value) => {
        if (active) setCatalog(value);
      })
      .catch((e) => {
        if (active) setCatalogError(errorText(e));
      });
    return () => {
      active = false;
    };
  }, [baseUrl, token, catalogAttempt]);
  const [refresh, setRefresh] = useState(0);
  const [loadError, setLoadError] = useState("");
  const [applied, setApplied] = useState(false);
  const [goal, setGoal] = useState<TrainingGoal>();
  const [count, setCount] = useState<number>();
  const [days, setDays] = useState<WeekdayCode[]>([]);
  const [minutes, setMinutes] = useState<45 | 60>();
  const [gear, setGear] = useState<ExerciseEquipmentCode[]>([]);
  const [health, setHealth] = useState<HealthDisclosureStatus>();
  const [limits, setLimits] = useState<HealthLimitationCode[]>([]);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [message, setMessage] = useState("");
  const [draft, setDraft] = useState<TrainingPlanDraftDto>();
  const [busy, setBusy] = useState(false);
  const [blocked, setBlocked] = useState(false);
  const [retryTime, setRetryTime] = useState<number>();
  const [now, setNow] = useState(Date.now);
  const lock = useRef(false);
  const previewRequest = useRef<TrainingPlanPreviewRequest | null>(null);
  const applyRequest = useRef<ApplyTrainingPlanRequest | null>(null);

  useEffect(() => {
    if (step !== "current") return;
    let active = true;
    setLoadError("");
    currentPlan({ baseUrl, token })
      .then((result) => {
        if (active) setCurrent(result.plan);
      })
      .catch((e) => {
        if (active) {
          setCurrent(undefined);
          setLoadError(errorText(e));
        }
      });
    return () => {
      active = false;
    };
  }, [baseUrl, token, refresh, step]);

  useEffect(() => {
    const end = retryTime ?? (draft ? Date.parse(draft.expiresAt) : undefined);
    if (!end) return;
    if (end <= Date.now()) {
      setNow(Date.now());
      setRetryTime(undefined);
      return;
    }
    const timer = setTimeout(
      () => {
        setNow(Date.now());
        setRetryTime(undefined);
      },
      end - Date.now() + 1,
    );
    return () => clearTimeout(timer);
  }, [retryTime, draft]);

  function edit() {
    if (lock.current) return;
    setStep("survey");
    setMessage("");
    setErrors({});
    setBlocked(false);
    setApplied(false);
    setDraft(undefined);
    previewRequest.current = null;
    applyRequest.current = null;
  }
  function review() {
    const missing: Record<string, string> = {};
    if (!goal) missing.goal = "Chọn mục tiêu tập luyện.";
    if (!count) missing.daysPerWeek = "Chọn số buổi mỗi tuần.";
    if (!count || days.length !== count)
      missing.availableDays = "Số ngày đã chọn phải bằng số buổi mỗi tuần.";
    if (!minutes) missing.sessionMinutes = "Chọn thời lượng cho mỗi buổi.";
    if (!gear.length)
      missing.equipmentCodes =
        "Chọn ít nhất một loại dụng cụ hoặc trọng lượng cơ thể.";
    if (!health)
      missing["healthDisclosure.status"] =
        "Chọn một phương án, kể cả khi bạn chưa muốn trả lời.";
    if (health === "HAS_LIMITATIONS" && !limits.length)
      missing["healthDisclosure.limitationCodes"] = "Chọn ít nhất một hạn chế.";
    setErrors(missing);
    if (!goal || !count || !minutes || !health || Object.keys(missing).length)
      return;
    previewRequest.current = {
      requestId: randomUUID(),
      goal,
      daysPerWeek: count,
      availableDays: [...days],
      sessionMinutes: minutes,
      equipmentCodes: [...gear],
      healthDisclosure: {
        status: health,
        limitationCodes: health === "HAS_LIMITATIONS" ? [...limits] : [],
      },
    };
    setMessage("");
    setStep("review");
  }

  async function generate() {
    const request = previewRequest.current;
    if (
      !request ||
      lock.current ||
      blocked ||
      (retryTime && retryTime > Date.now())
    )
      return;
    lock.current = true;
    setBusy(true);
    setMessage("");
    try {
      const result = await previewPlan(conn, request);
      if (
        result.status !== "READY" ||
        Date.parse(result.expiresAt) <= Date.now()
      ) {
        previewRequest.current = { ...request, requestId: randomUUID() };
        setMessage("Bản nháp không còn hiệu lực. Hãy tạo bản nháp mới.");
        return;
      }
      setDraft(result);
      setNow(Date.now());
      setStep("draft");
      applyRequest.current = null;
    } catch (e) {
      const code = e instanceof MobileApiError ? e.body.code : undefined;
      if (code === "VALIDATION_ERROR" && e instanceof MobileApiError) {
        const raw = e.body.fieldErrors ?? {};
        setErrors(
          Object.fromEntries(
            Object.entries(raw).map(([k, v]) => [k, Array.isArray(v) ? v.join(", ") : v]),
          ),
        );
        setStep("survey");
      }
      if (
        code === "SAFETY_REVIEW_REQUIRED" ||
        code === "FORBIDDEN" ||
        code === "ROLE_FORBIDDEN" ||
        code === "MEMBER_PROFILE_NOT_FOUND"
      )
        setBlocked(true);
      if (
        code === "AI_RATE_LIMITED" &&
        e instanceof MobileApiError &&
        e.body.retryAt
      ) {
        setRetryTime(Date.parse(e.body.retryAt));
      }
      if (
        code === "AI_OUTPUT_REJECTED" ||
        code === "AI_UNAVAILABLE" ||
        code === "IDEMPOTENCY_KEY_REUSED"
      ) {
        previewRequest.current = { ...request, requestId: randomUUID() };
      }
      setMessage(
        code === "AI_OUTPUT_REJECTED"
          ? "Bản nháp chưa vượt qua kiểm định an toàn. Bạn có thể tạo lại hoặc chỉnh câu trả lời."
          : errorText(e),
      );
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }

  function saved(plan: TrainingPlanDto) {
    setCurrent(plan);
    setApplied(true);
    setStep("current");
    setDraft(undefined);
    setMessage("");
    previewRequest.current = null;
    applyRequest.current = null;
    setHealth(undefined);
    setLimits([]);
  }
  async function confirm() {
    if (
      !draft ||
      lock.current ||
      (!applyRequest.current && Date.parse(draft.expiresAt) <= Date.now())
    )
      return;
    lock.current = true;
    setBusy(true);
    setMessage("");
    try {
      applyRequest.current ??= {
        requestId: randomUUID(),
        expectedVersion: draft.version,
      };
      const result = await applyPlan(conn, draft.draftId, applyRequest.current);
      if (
        result.draftId !== draft.draftId ||
        result.version !== draft.version ||
        !result.appliedAt
      )
        throw new Error();
      saved(result);
    } catch (e) {
      const code = e instanceof MobileApiError ? e.body.code : undefined;
      if (
        code === "DRAFT_NOT_FOUND" ||
        code === "DRAFT_EXPIRED" ||
        code === "DRAFT_VERSION_CONFLICT" ||
        code === "DRAFT_ALREADY_APPLIED"
      ) {
        setDraft(undefined);
        applyRequest.current = null;
        if (previewRequest.current)
          previewRequest.current = {
            ...previewRequest.current,
            requestId: randomUUID(),
          };
        setStep("review");
        setMessage(errorText(e));
        return;
      }
      if (!(e instanceof MobileApiError) || !e.status || e.status >= 500) {
        try {
          const { plan } = await currentPlan(conn);
          if (
            plan?.draftId === draft.draftId &&
            plan.version === draft.version &&
            plan.appliedAt
          ) {
            saved(plan);
            return;
          }
        } catch {
          /* The same apply request remains available for replay. */
        }
        setMessage(
          "Chưa xác nhận được kết quả. Hãy thử lại để kiểm tra cùng yêu cầu.",
        );
      } else {
        setBlocked(true);
        setMessage(errorText(e));
      }
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  const expired = !!draft && Date.parse(draft.expiresAt) <= now;
  return (
    <View style={s.layout}>
      {step !== "review" && !!message && (
        <View accessibilityRole="alert" style={s.warningBanner}>
          <Text style={s.warningBannerText}>⚠️ {message}</Text>
        </View>
      )}
      {step === "current" && (
        <>
          <Text accessibilityRole="header" style={s.title}>
            Kế hoạch hiện tại
          </Text>
          {applied && current && (
            <Text accessibilityLiveRegion="polite" style={s.success}>
              Đã áp dụng kế hoạch
            </Text>
          )}
          {loadError ? (
            <>
              <Text accessibilityRole="alert" style={s.error}>
                {loadError}
              </Text>
              <Action
                secondary
                label="Thử tải lại"
                onPress={() => setRefresh((v) => v + 1)}
              />
            </>
          ) : current === undefined ? (
            <ActivityIndicator
              color={C.lime}
              accessibilityLabel="Đang tải kế hoạch"
            />
          ) : current ? (
            <>
              <Text style={s.muted}>
                Áp dụng lúc {dateTime(current.appliedAt)}
              </Text>
              <PlanDays plan={current} catalog={catalog} onStartDay={onStartDay} />
            </>
          ) : (
            <Text style={s.body}>Bạn chưa có kế hoạch tập đang áp dụng.</Text>
          )}
          <Action label="Tạo kế hoạch mới" onPress={edit} />
        </>
      )}
      {step === "survey" && (
        <>
          <Text accessibilityRole="header" style={s.title}>
            Khảo sát tập luyện
          </Text>
          <Choices
            title="Mục tiêu"
            choices={options(goals)}
            selected={goal ? [goal] : []}
            change={setGoal}
            error={errors.goal}
          />
          <Choices
            title="Số buổi mỗi tuần"
            choices={trainingDays}
            selected={count ? [count] : []}
            change={setCount}
            error={errors.daysPerWeek}
          />
          <Choices
            title="Ngày có thể tập"
            choices={options(weekdays)}
            selected={days}
            change={(day) => setDays(toggle(days, day))}
            error={errors.availableDays}
          />
          <Choices
            title="Thời lượng mỗi buổi"
            choices={durations}
            selected={minutes ? [minutes] : []}
            change={setMinutes}
            error={errors.sessionMinutes}
          />
          <Choices
            title="Dụng cụ có sẵn"
            choices={catalog?.equipmentCodes ?? []}
            selected={gear}
            change={(v) => setGear(toggle(gear, v))}
            error={errors.equipmentCodes}
          />
          {catalogError ? (
            <>
              <Text accessibilityRole="alert" style={s.error}>
                {catalogError}
              </Text>
              <Action
                secondary
                label="Tải lại danh mục dụng cụ"
                onPress={() => setCatalogAttempt((v) => v + 1)}
              />
            </>
          ) : !catalog ? (
            <ActivityIndicator
              accessibilityLabel="Đang tải dụng cụ"
              color={C.lime}
            />
          ) : (
            !catalog.equipmentCodes.length && (
              <Text style={s.warning}>Danh mục chưa có dụng cụ để chọn.</Text>
            )
          )}
          <Choices
            title="Hạn chế vận động"
            choices={options(disclosures)}
            selected={health ? [health] : []}
            change={(v) => {
              setHealth(v);
              if (v !== "HAS_LIMITATIONS") setLimits([]);
            }}
            error={errors["healthDisclosure.status"] ?? errors.healthDisclosure}
          />
          {health === "HAS_LIMITATIONS" && (
            <Choices
              title="Hạn chế cần lưu ý"
              choices={options(limitations)}
              selected={limits}
              change={(v) => setLimits(toggle(limits, v))}
              error={errors["healthDisclosure.limitationCodes"]}
            />
          )}
          <Action label="Rà soát câu trả lời" onPress={review} />
          <Action
            secondary
            label="Xem kế hoạch hiện tại"
            onPress={() => {
              setMessage("");
              setStep("current");
            }}
          />
        </>
      )}
      {step === "review" && goal && health && (
        <>
          <Text accessibilityRole="header" style={s.title}>
            Rà soát câu trả lời
          </Text>
          {!!message && (
            <View accessibilityRole="alert" style={s.warningBanner}>
              <Text style={s.warningBannerText}>⚠️ {message}</Text>
            </View>
          )}
          <Text style={s.heading}>Thông tin lộ trình</Text>
          <View style={s.reviewCard}>
            <View style={[s.kvRow, s.kvRowDivider]}>
              <Text style={s.kvLabel}>Mục tiêu</Text>
              <Text style={[s.kvValue, s.kvValueLime]}>{goals[goal]}</Text>
            </View>
            <View style={[s.kvRow, s.kvRowDivider]}>
              <Text style={s.kvLabel}>Tần suất</Text>
              <Text style={s.kvValue}>
                {count} buổi/tuần ({days.map((d) => weekdays[d]).join(", ")}) ·{" "}
                {minutes} phút/buổi
              </Text>
            </View>
            <View style={[s.kvRow, s.kvRowDivider]}>
              <Text style={s.kvLabel}>Dụng cụ</Text>
              <Text style={[s.kvValue, s.kvValueLime]}>
                {gear
                  .map(
                    (d) =>
                      catalog?.equipmentCodes.find((e) => e.code === d)?.label ??
                      d,
                  )
                  .join(", ")}
              </Text>
            </View>
            <View style={s.kvRow}>
              <Text style={s.kvLabel}>Sức khỏe</Text>
              <Text
                style={[
                  s.kvValue,
                  health !== "ANSWERED_NONE" ? s.kvValueAmber : undefined,
                ]}
              >
                {disclosures[health]}
                {limits.length
                  ? " · " + limits.map((l) => limitations[l]).join(", ")
                  : ""}
                {health !== "ANSWERED_NONE" ? " ⚠️" : ""}
              </Text>
            </View>
          </View>
          {!!retryTime && retryTime > now && (
            <Text style={s.warning}>
              Có thể thử lại lúc {dateTime(new Date(retryTime).toISOString())}.
            </Text>
          )}
          <Action
            label={busy ? "Đang tạo bản nháp…" : "Tạo bản nháp"}
            onPress={() => void generate()}
            disabled={busy || blocked || !!(retryTime && retryTime > now)}
          />
          <Action
            secondary
            label="Chỉnh câu trả lời"
            onPress={edit}
            disabled={busy}
          />
        </>
      )}
      {step === "draft" && draft && (
        <>
          <Text accessibilityRole="header" style={s.title}>
            Bản nháp kế hoạch
          </Text>
          <Text style={s.muted}>
            Phiên bản {draft.version} · Hết hạn {dateTime(draft.expiresAt)}
          </Text>
          <PlanDays plan={draft} catalog={catalog} />
          {expired && (
            <Text style={s.warning}>
              Bản nháp đã hết hạn. Hãy tạo lại từ khảo sát.
            </Text>
          )}
          <Action
            label="Áp dụng kế hoạch"
            disabled={expired}
            onPress={() => {
              setMessage("");
              setStep("confirm");
            }}
          />
          <Action secondary label="Chỉnh câu trả lời" onPress={edit} />
        </>
      )}
      {step === "confirm" && draft && (
        <View style={s.card}>
          <Text accessibilityRole="header" style={s.title}>
            Áp dụng bản nháp này?
          </Text>
          <Text style={s.body}>
            {goals[draft.goal]} · {draft.daysPerWeek} buổi/tuần ·{" "}
            {draft.sessionMinutes} phút/buổi
          </Text>
          <Text style={s.body}>
            Kế hoạch này sẽ trở thành kế hoạch hiện tại của bạn.
          </Text>
          {expired && !applyRequest.current && (
            <Text style={s.warning}>
              Bản nháp đã hết hạn. Hãy quay lại và tạo bản mới.
            </Text>
          )}
          <Action
            label={busy ? "Đang áp dụng…" : "Xác nhận áp dụng"}
            disabled={busy || blocked || (expired && !applyRequest.current)}
            onPress={() => void confirm()}
          />
          <Action
            secondary
            label="Quay lại bản nháp"
            disabled={busy}
            onPress={() => {
              setMessage("");
              setStep("draft");
            }}
          />
        </View>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  layout: { gap: 16 },
  field: { gap: 8, paddingVertical: 6 },
  card: { borderRadius: 16, padding: 16, backgroundColor: C.cardDark, gap: 10 },
  title: { color: C.white, fontSize: 22, fontWeight: "700" },
  heading: { color: C.white, fontSize: 17, fontWeight: "700" },
  body: { color: C.softGray, fontSize: 16, lineHeight: 23 },
  muted: { color: C.mutedOnDark, fontSize: 15, lineHeight: 22 },
  error: { color: C.coral, fontSize: 15 },
  warning: { color: C.amber, fontSize: 16, lineHeight: 23 },
  success: { color: C.lime, fontSize: 16 },
  row: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  button: {
    minHeight: 46,
    minWidth: 46,
    padding: 12,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 12,
  },
  lightLabel: { color: C.softGray, fontWeight: "600", fontSize: 16 },
  darkLabel: { color: C.ink, fontWeight: "700", fontSize: 16 },
  neutral: { backgroundColor: C.strokeDark },
  primary: { backgroundColor: C.lime },
  dim: { opacity: 0.5 },
  exercise: {
    borderTopWidth: 1,
    borderColor: C.strokeDark,
    paddingTop: 12,
    gap: 5,
  },
  kvRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: 12,
    paddingVertical: 12,
  },
  kvRowDivider: {
    borderBottomWidth: 1,
    borderBottomColor: C.strokeDark,
  },
  kvLabel: { color: C.mutedOnDark, fontSize: 15, lineHeight: 22 },
  kvValue: {
    flexShrink: 1,
    textAlign: "right",
    color: C.white,
    fontSize: 15,
    fontWeight: "600",
    lineHeight: 22,
  },
  kvValueLime: { color: C.lime, fontWeight: "700" },
  kvValueAmber: { color: C.amber, fontWeight: "700" },
  reviewCard: {
    borderRadius: 16,
    paddingHorizontal: 16,
    paddingVertical: 4,
    backgroundColor: C.cardDark,
    borderWidth: 1,
    borderColor: C.strokeDark,
  },
  warningBanner: {
    borderRadius: 12,
    padding: 12,
    backgroundColor: "rgba(245, 158, 11, 0.12)",
    borderWidth: 1,
    borderColor: "rgba(245, 158, 11, 0.45)",
  },
  warningBannerText: {
    color: C.amber,
    fontSize: 14,
    lineHeight: 20,
    fontWeight: "600",
  },
});
