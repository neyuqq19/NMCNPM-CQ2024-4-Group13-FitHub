import { MobileBackHeader } from "./MobileBackHeader";
// UC13 — Nhật ký tập luyện (WKO-01..05).
import React, { useCallback, useEffect, useRef, useState } from "react";
import * as Crypto from "expo-crypto";
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import Feather from "@expo/vector-icons/Feather";
import type {
  ExerciseEquipmentInstanceDto,
  ExerciseSummaryDto,
  HealthLimitationCode,
  PersonalRecordDto,
  ReplaceWorkoutExerciseRequest,
  SwapReason,
  SwapSuggestionOptionDto,
  SwapSuggestionsRequest,
  SwapSuggestionsResponse,
  WorkoutHistoryResponse,
  WorkoutSessionDto,
  WorkoutSessionStatus,
  WorkoutSetType,
} from "@fithub/contracts";
import {
  deleteWorkout,
  getExerciseDetail,
  getMyPersonalRecords,
  getMyWorkouts,
  getWorkout,
  replaceWorkoutExercise,
  requestExerciseSwapSuggestions,
  saveWorkout,
  MobileApiError,
} from "./api";
import { formatEquipmentInstanceStatus, labelForEquipment, labelForMovement, labelForMuscle } from "./exerciseLabels";
import { ExerciseLibraryPanel } from "./ExerciseLibraryPanel";
import { currentPlan } from "./trainingPlanApi";
import { C } from "./theme";
import { clockVN, dayVN, resolvePerformedAt, todayVN } from "./workoutTime";
import type { PlanStart } from "./workoutFromPlan";
import type { MobileSession } from "./types";

const LIMITATION_OPTIONS: { code: HealthLimitationCode; label: string }[] = [
  { code: "KNEE_PAIN", label: "Đau gối" },
  { code: "LOWER_BACK_PAIN", label: "Đau lưng dưới" },
  { code: "SHOULDER_PAIN", label: "Đau vai" },
  { code: "WRIST_PAIN", label: "Đau cổ tay" },
  { code: "HYPERTENSION", label: "Cao huyết áp" },
];

const SET_TYPES: { type: WorkoutSetType; label: string }[] = [
  { type: "W", label: "Khởi động" },
  { type: "R", label: "Hiệp chính" },
  { type: "D", label: "Drop set" },
  { type: "F", label: "Tới thất bại" },
];
const REST_OPTIONS = [60, 90, 120];
const gold = "#FFD54A";

type SetDraft = { key: string; setType: WorkoutSetType; kg: string; reps: string; done: boolean };
type ExerciseDraft = {
  key: string;
  exerciseId: string | null;
  workoutExerciseId?: string | null;
  name: string;
  isCompleted: boolean;
  sets: SetDraft[];
  prescription?: string;
};
type Tab = "log" | "history" | "records";

let seq = 0;
const uid = () => `k${++seq}`;
const toNum = (s: string) => Number(s.replace(",", "."));
/** Number with vi-VN thousands separator and up to 2 decimals. */
export function fmt(n: number) {
  const [int, dec] = (Math.round(n * 100) / 100).toFixed(2).split(".");
  const grouped = int.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  const d = dec.replace(/0+$/, "");
  return d ? `${grouped},${d}` : grouped;
}
const viDate = (d: string) => d.split("-").reverse().join("/");
/** Preview only; the server computes the stored value (calculateEpley1RM). */
function epley(setType: WorkoutSetType, kg: number, reps: number) {
  if (setType !== "R" || !(kg > 0) || !(reps >= 1) || !Number.isInteger(reps)) return null;
  return reps === 1 ? kg : Math.round(kg * (1 + reps / 30) * 100) / 100;
}
const newSet = (from?: SetDraft): SetDraft => ({
  key: uid(),
  setType: from?.setType ?? "R",
  kg: from?.kg ?? "",
  reps: from?.reps ?? "",
  done: false,
});
const errorText = (e: unknown) => {
  if (e instanceof MobileApiError) return e.body.message;
  return e instanceof Error ? e.message : "Không thể hoàn tất yêu cầu.";
};

// ---------------------------------------------------------------------------
// WKO-05 — Rest timer 60–120 s
// ---------------------------------------------------------------------------
export function RestTimerBar({
  runId,
  seconds,
  onSeconds,
}: {
  /** Changes every time a set is completed; restarts the countdown. */
  runId: number;
  seconds: number;
  onSeconds: (s: number) => void;
}) {
  const [endsAt, setEndsAt] = useState<number | null>(null);
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    if (runId) setEndsAt(Date.now() + seconds * 1000);
  }, [runId]);
  useEffect(() => {
    if (endsAt === null) return;
    const t = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(t);
  }, [endsAt]);
  if (endsAt === null) return null;
  // `now` only drives re-renders; always measure against the real clock.
  void now;
  const left = Math.max(0, Math.ceil((endsAt - Date.now()) / 1000));
  const mm = String(Math.floor(left / 60)).padStart(2, "0");
  const ss = String(left % 60).padStart(2, "0");
  return (
    <View style={s.timer} accessibilityLiveRegion="polite" testID="rest-timer">
      <View style={s.between}>
        <Text style={s.timerLabel}>{left > 0 ? "Nghỉ giữa hiệp" : "Hết giờ nghỉ — vào hiệp tiếp theo!"}</Text>
        <Text style={s.timerClock} accessibilityLabel={`Còn ${left} giây nghỉ`}>
          {mm}:{ss}
        </Text>
      </View>
      <View style={s.row}>
        {REST_OPTIONS.map((sec) => (
          <Pressable
            key={sec}
            accessibilityRole="button"
            style={[s.chip, seconds === sec && s.chipOn]}
            onPress={() => {
              onSeconds(sec);
              setEndsAt(Date.now() + sec * 1000);
            }}
          >
            <Text style={[s.chipText, seconds === sec && s.chipTextOn]}>{sec}s</Text>
          </Pressable>
        ))}
        <Pressable
          accessibilityRole="button"
          style={s.chip}
          onPress={() => setEndsAt((e) => Math.max(e ?? 0, Date.now()) + 15000)}
        >
          <Text style={s.chipText}>+15s</Text>
        </Pressable>
        <Pressable accessibilityRole="button" style={s.chip} onPress={() => setEndsAt(null)}>
          <Text style={s.chipText}>Bỏ qua nghỉ</Text>
        </Pressable>
      </View>
    </View>
  );
}

// ---------------------------------------------------------------------------
// Home card — số buổi tập thật trong tháng (WKO-03)
// ---------------------------------------------------------------------------
export function WorkoutSummaryCard({
  baseUrl,
  session,
  onOpen,
}: {
  baseUrl: string;
  session: MobileSession;
  onOpen: () => void;
}) {
  const [stats, setStats] = useState<WorkoutHistoryResponse["stats"] | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    let live = true;
    getMyWorkouts(baseUrl, session, { pageSize: 1 })
      .then((r) => live && setStats(r.stats))
      .catch((e) => live && setError(errorText(e)));
    return () => {
      live = false;
    };
  }, [baseUrl, session.accessToken]);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Mở nhật ký tập luyện"
      style={[s.card, { backgroundColor: C.lavender, marginTop: 16 }]}
      onPress={onOpen}
    >
      <Text style={s.cardTitle}>Nhật ký tập luyện</Text>
      {error ? (
        <Text style={s.errorDark}>{error}</Text>
      ) : !stats ? (
        <ActivityIndicator color={C.ink} />
      ) : (
        <>
          <Text style={s.big}>
            {stats.sessionsThisMonth}
            <Text style={s.bigUnit}> buổi đã ghi trong tháng</Text>
          </Text>
          <Text style={s.metaDark}>
            {stats.totalMinutesThisMonth ? `${stats.totalMinutesThisMonth} phút · ` : ""}
            {fmt(stats.totalVolumeThisMonth)} kg · chuỗi {stats.currentStreakDays} ngày
          </Text>
        </>
      )}
      <View style={s.darkPill}>
        <Text style={s.darkPillText}>Mở nhật ký tập luyện →</Text>
      </View>
    </Pressable>
  );
}

// ---------------------------------------------------------------------------
// Màn hình 10_WORKOUT_LOG
// ---------------------------------------------------------------------------
export function WorkoutLogPanel({
  baseUrl,
  session,
  onBack,
  onNotifications,
  startFromPlan,
  onPlanConsumed,
  onOpenProgress,
  onOpenAssistant,
}: {
  baseUrl: string;
  session: MobileSession;
  onBack: () => void;
  onNotifications?: () => void;
  /** UC18 → UC13: bài của một ngày trong kế hoạch (đổi `nonce` để nạp lại). */
  startFromPlan?: PlanStart | null;
  onPlanConsumed?: () => void;
  onOpenProgress?: () => void;
  onOpenAssistant?: () => void;
}) {
  const [tab, setTab] = useState<Tab>("log");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingUpdatedAt, setEditingUpdatedAt] = useState<string | null>(null);
  const [editingPerformedAt, setEditingPerformedAt] = useState<string | null>(null);
  const [editingPerformedOn, setEditingPerformedOn] = useState<string | null>(null);
  const [sessionStatus, setSessionStatus] = useState<WorkoutSessionStatus>("COMPLETED");
  const [title, setTitle] = useState("");
  const [performedOn, setPerformedOn] = useState(todayVN());
  const [performedClock, setPerformedClock] = useState("");
  const [duration, setDuration] = useState("");
  const [notes, setNotes] = useState("");
  const [exercises, setExercises] = useState<ExerciseDraft[]>([]);
  const [customName, setCustomName] = useState("");
  const [pickerOpen, setPickerOpen] = useState(false);
  const [pickerReplacementKey, setPickerReplacementKey] = useState<string | null>(null);
  const [swapTarget, setSwapTarget] = useState<ExerciseDraft | null>(null);
  const [swapReason, setSwapReason] = useState<SwapReason>("EQUIPMENT_OCCUPIED");
  const [discomfortReported, setDiscomfortReported] = useState(false);
  const [equipmentInstances, setEquipmentInstances] = useState<ExerciseEquipmentInstanceDto[]>([]);
  const [occupiedEquipmentIds, setOccupiedEquipmentIds] = useState<string[]>([]);
  const [limitationCodes, setLimitationCodes] = useState<HealthLimitationCode[]>([]);
  const [swapResponse, setSwapResponse] = useState<SwapSuggestionsResponse | null>(null);
  const [selectedSwap, setSelectedSwap] = useState<SwapSuggestionOptionDto | null>(null);
  const [confirmSwapOpen, setConfirmSwapOpen] = useState(false);
  const [swapBusy, setSwapBusy] = useState(false);
  const [swapError, setSwapError] = useState("");
  const [swapNotice, setSwapNotice] = useState("");
  const swapPending = useRef<SwapSuggestionsRequest | null>(null);
  const replacePending = useRef<ReplaceWorkoutExerciseRequest | null>(null);
  const [catalogUnavailable, setCatalogUnavailable] = useState(false);
  const markCatalogUnavailable = useCallback(() => setCatalogUnavailable(true), []);
  const markCatalogAvailable = useCallback(() => setCatalogUnavailable(false), []);
  const [restSeconds, setRestSeconds] = useState(90);
  const [restRun, setRestRun] = useState(0);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");
  const [saved, setSaved] = useState<WorkoutSessionDto | null>(null);

  const [history, setHistory] = useState<WorkoutHistoryResponse | null>(null);
  const [records, setRecords] = useState<PersonalRecordDto[] | null>(null);
  const [listError, setListError] = useState("");
  const [loadingList, setLoadingList] = useState(false);
  const [expanded, setExpanded] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);
  const scroll = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const [pendingPlan, setPendingPlan] = useState<PlanStart | null>(null);
  const saveLock = useRef(false);
  function importPlan(plan: PlanStart) {
    resetForm();
    setTitle(plan.title);
    setExercises(plan.exercises.map((ex) => ({
      key: uid(), name: ex.name, exerciseId: ex.exerciseId, prescription: ex.prescription, isCompleted: false,
      sets: Array.from({ length: ex.sets }, () => ({ ...newSet(), reps: ex.reps })),
    })));
    setCustomName("");
    setSaved(null);
    setTab("log");
    setPendingPlan(null);
    scroll.current?.scrollTo({ y: 0, animated: false });
  }
  useEffect(() => {
    if (!startFromPlan) return;
    if (title || exercises.length || notes || duration || customName || editingId || performedOn !== todayVN() || saveLock.current) {
      setPendingPlan(startFromPlan);
    } else importPlan(startFromPlan);
    onPlanConsumed?.();
  }, [startFromPlan?.nonce]);

  async function loadLists(page = 1) {
    setLoadingList(true);
    setListError("");
    try {
      const [h, r] = await Promise.all([
        getMyWorkouts(baseUrl, session, { page, pageSize: 10 }),
        getMyPersonalRecords(baseUrl, session),
      ]);
      setHistory((prev) =>
        page > 1 && prev ? { ...h, items: [...prev.items, ...h.items] } : h,
      );
      setRecords(r);
    } catch (e) {
      setListError(errorText(e));
    } finally {
      setLoadingList(false);
    }
  }
  useEffect(() => {
    void loadLists();
  }, [baseUrl, session.accessToken]);

  function resetForm() {
    setEditingId(null);
    setEditingUpdatedAt(null);
    setEditingPerformedAt(null);
    setEditingPerformedOn(null);
    setSessionStatus("COMPLETED");
    setTitle("");
    setPerformedOn(todayVN());
    setPerformedClock("");
    setDuration("");
    setNotes("");
    setExercises([]);
    setFormError("");
  }
  function addExercise(name: string, exerciseId: string | null = null) {
    const n = name.trim().replace(/\s+/g, " ");
    if (!n) return;
    if (
      (exerciseId && exercises.some((e) => e.exerciseId === exerciseId)) ||
      (!exerciseId && exercises.some((e) => !e.exerciseId && e.name.toLowerCase() === n.toLowerCase()))
    ) {
      setFormError(`Bài "${n}" đã có trong buổi tập.`);
      return;
    }
    setFormError("");
    setSaved(null);
    setExercises((list) => [
      ...list,
      {
        key: uid(),
        exerciseId,
        name: n,
        isCompleted: sessionStatus === "COMPLETED",
        sets: [newSet()],
      },
    ]);
    setCustomName("");
  }
  function handlePickExercise(ex: ExerciseSummaryDto) {
    setPickerOpen(false);
    if (pickerReplacementKey) {
      if (exercises.some((item) => item.key !== pickerReplacementKey && item.exerciseId === ex.id)) {
        setPickerReplacementKey(null);
        setFormError(`Bài "${ex.name}" đã có trong buổi tập.`);
        return;
      }
      setExercises((list) => list.map((item) => item.key === pickerReplacementKey
        ? { ...item, exerciseId: ex.id, workoutExerciseId: null, name: ex.name, prescription: undefined, isCompleted: sessionStatus === "COMPLETED" }
        : item));
      setPickerReplacementKey(null);
      setFormError("");
      return;
    }
    addExercise(ex.name, ex.id);
  }

  async function loadEquipment(target: ExerciseDraft) {
    setEquipmentInstances([]);
    if (!target.exerciseId) return;
    try {
      const detail = await getExerciseDetail(baseUrl, session, target.exerciseId);
      setEquipmentInstances(detail.equipmentStatus.instances ?? []);
    } catch {
      // Equipment instances are optional; the AI request still works with [].
      setEquipmentInstances([]);
    }
  }
  function openSwap(target: ExerciseDraft) {
    setSwapTarget(target);
    setSwapReason("EQUIPMENT_OCCUPIED");
    setDiscomfortReported(false);
    setOccupiedEquipmentIds([]);
    setLimitationCodes([]);
    setSwapResponse(null);
    setSelectedSwap(null);
    setSwapError("");
    setSwapNotice("");
    swapPending.current = null;
    replacePending.current = null;
    void loadEquipment(target);
    void currentPlan({ baseUrl, token: session.accessToken })
      .then((res) => {
        const codes = res.plan?.healthDisclosure?.limitationCodes ?? [];
        if (codes.length) {
          setLimitationCodes(codes);
          swapPending.current = null;
        }
      })
      .catch(() => {});
  }
  async function requestSuggestions() {
    if (!swapTarget || !editingId || !swapTarget.workoutExerciseId || swapBusy) return;
    const request = swapPending.current ?? {
      requestId: Crypto.randomUUID(),
      workoutSessionId: editingId,
      workoutExerciseId: swapTarget.workoutExerciseId,
      reason: swapReason,
      occupiedEquipmentIds,
      discomfortReported,
      ...(limitationCodes.length ? { limitationCodes } : {}),
    };
    swapPending.current = request;
    setSwapBusy(true); setSwapError(""); setSwapNotice("");
    try {
      const response = await requestExerciseSwapSuggestions(baseUrl, session, request);
      setSwapResponse({ ...response, options: response.options.slice(0, 3) });
      swapPending.current = null;
    } catch (reason) {
      if (reason instanceof MobileApiError) {
        if (reason.status === 404) setSwapError("API gợi ý đổi bài tập chưa được tích hợp trên máy chủ (404).");
        else if (reason.status === 409 && reason.body.code === "SESSION_NOT_MODIFIABLE") setSwapError("Chỉ buổi tập ở trạng thái Đang tập mới có thể xin gợi ý đổi bài.");
        else if (reason.status === 409 && reason.body.code === "EXERCISE_ALREADY_COMPLETED") setSwapError("Bài tập này đã đánh dấu hoàn thành nên không thể đổi bài.");
        else if (reason.status === 422 && reason.body.code === "SAFETY_REVIEW_REQUIRED") setSwapError("Cần dừng tập và trao đổi với huấn luyện viên hoặc nhân viên y tế trước khi tiếp tục.");
        else if (reason.status === 422 && reason.body.code === "NO_SAFE_ALTERNATIVE") setSwapError("Không có phương án thay thế an toàn. Hãy dừng bài tập và nhờ huấn luyện viên hỗ trợ.");
        else if (reason.status === 422 && reason.body.code === "AI_OUTPUT_REJECTED") setSwapError("Đề xuất không vượt qua kiểm tra an toàn. Hãy nhờ huấn luyện viên hỗ trợ.");
        else if (reason.status === 429 || reason.body.code === "AI_RATE_LIMITED") setSwapError("Bạn đã yêu cầu gợi ý quá nhanh. Vui lòng đợi một lát rồi thử lại.");
        else if (reason.status === 503 || reason.body.code === "AI_UNAVAILABLE") setSwapError("AI hiện tạm thời không khả dụng. Có thể thử lại cùng yêu cầu.");
        else if (reason.status === 0 || reason.body.code === "NETWORK_ERROR") setSwapError("Mất kết nối. Thử lại sẽ gửi cùng requestId và nội dung.");
        else setSwapError(reason.body.message);
      } else setSwapError(errorText(reason));
    } finally { setSwapBusy(false); }
  }
  async function confirmSwap() {
    if (!swapTarget || !editingId || !swapTarget.workoutExerciseId || !swapResponse || !selectedSwap || swapBusy || !editingUpdatedAt) return;
    const request = replacePending.current ?? {
      requestId: Crypto.randomUUID(),
      suggestionId: swapResponse.suggestionId,
      replacementExerciseId: selectedSwap.exerciseId,
      expectedSessionUpdatedAt: editingUpdatedAt,
    };
    replacePending.current = request;
    setSwapBusy(true); setSwapError("");
    try {
      const response = await replaceWorkoutExercise(baseUrl, session, editingId, swapTarget.workoutExerciseId, request);
      edit(response.session);
      setSwapTarget(null); setSwapResponse(null); setSelectedSwap(null);
      setConfirmSwapOpen(false);
      replacePending.current = null;
      setSwapNotice("");
      await loadLists();
    } catch (reason) {
      if (reason instanceof MobileApiError && reason.status === 409 && reason.body.code === "SESSION_CHANGED") {
        replacePending.current = null;
        swapPending.current = null;
        setSwapResponse(null); setSelectedSwap(null);
        setConfirmSwapOpen(false);
        try {
          const fresh = await getWorkout(baseUrl, session, editingId);
          edit(fresh);
          const current = fresh.exercises.find((exercise) => exercise.id === swapTarget.workoutExerciseId);
          if (current) {
            const currentTarget: ExerciseDraft = {
              key: uid(),
              exerciseId: current.exerciseId ?? null,
              workoutExerciseId: current.id,
              name: current.exerciseName,
              isCompleted: current.isCompleted ?? false,
              sets: [],
            };
            setSwapTarget(currentTarget);
            void loadEquipment(currentTarget);
            setSwapNotice("Buổi tập đã thay đổi. Đã tải dữ liệu mới; hãy xin gợi ý mới trước khi đổi bài.");
          } else {
            setSwapTarget(null);
            setFormError("Buổi tập đã thay đổi và bài này không còn trong buổi tập. Đã tải phiên bản mới nhất.");
          }
        } catch { setSwapError("Buổi tập đã thay đổi. Không ghi đè dữ liệu; vui lòng tải lại lịch sử."); }
      } else if (
        reason instanceof MobileApiError &&
        (reason.status === 410 ||
          reason.body.code === "SUGGESTION_EXPIRED" ||
          reason.body.code === "SUGGESTION_ALREADY_CONSUMED")
      ) {
        replacePending.current = null;
        swapPending.current = null;
        setSwapResponse(null); setSelectedSwap(null);
        setConfirmSwapOpen(false);
        setSwapError(
          reason.body.code === "SUGGESTION_ALREADY_CONSUMED"
            ? "Gợi ý đổi bài này đã được sử dụng trước đó. Hãy xin gợi ý mới."
            : "Gợi ý đổi bài đã hết hạn. Hãy xin gợi ý mới.",
        );
      } else if (reason instanceof MobileApiError && reason.status === 409 && reason.body.code === "SESSION_NOT_MODIFIABLE") {
        setConfirmSwapOpen(false);
        setSwapError("Buổi tập không còn ở trạng thái Đang tập nên không thể thay bài.");
      } else if (reason instanceof MobileApiError && reason.status === 409 && reason.body.code === "EXERCISE_ALREADY_COMPLETED") {
        setConfirmSwapOpen(false);
        setSwapError("Bài tập này đã đánh dấu hoàn thành nên không thể thay thế.");
      } else if (reason instanceof MobileApiError && reason.status === 404) setSwapError("API xác nhận đổi bài tập chưa được tích hợp trên máy chủ (404).");
      else if (reason instanceof MobileApiError && (reason.status === 0 || reason.body.code === "NETWORK_ERROR" || reason.status >= 500)) setSwapError("Không nhận được kết quả xác nhận. Có thể thử lại cùng requestId.");
      else if (reason instanceof MobileApiError && reason.status === 409 && reason.body.code === "IDEMPOTENCY_KEY_REUSED") {
        replacePending.current = null; setSwapResponse(null); setSelectedSwap(null);
        setSwapError("Yêu cầu bị từ chối vì requestId đã gắn với nội dung khác. Hãy xin gợi ý mới.");
      }
      else setSwapError(reason instanceof MobileApiError ? reason.body.message : errorText(reason));
    } finally { setSwapBusy(false); }
  }
  function patchSet(exKey: string, setKey: string, patch: Partial<SetDraft>) {
    setExercises((list) =>
      list.map((e) =>
        e.key !== exKey
          ? e
          : { ...e, sets: e.sets.map((st) => (st.key === setKey ? { ...st, ...patch } : st)) },
      ),
    );
  }
  function toggleDone(ex: ExerciseDraft, st: SetDraft) {
    if (!st.done) {
      const kg = toNum(st.kg);
      const reps = Number(st.reps);
      if (!st.kg.trim() || !(kg >= 0) || kg > 1000 || !Number.isInteger(reps) || reps < 1 || reps > 500) {
        setFormError(`${ex.name}: nhập mức tạ (0–1000 kg) và số lần (1–500) trước khi hoàn thành hiệp.`);
        return;
      }
      setFormError("");
      setRestRun((n) => n + 1); // WKO-05: start the rest timer
    }
    patchSet(ex.key, st.key, { done: !st.done });
  }

  function isValidSetDraft(st: SetDraft) {
    const kg = toNum(st.kg);
    const reps = Number(st.reps);
    return (
      st.kg.trim() !== "" &&
      kg >= 0 &&
      kg <= 1000 &&
      Number.isInteger(reps) &&
      reps >= 1 &&
      reps <= 500
    );
  }

  async function submit() {
    if (saveLock.current || pendingPlan) return;
    setFormError("");
    const inProgress = sessionStatus === "IN_PROGRESS";
    const payloadExercises = exercises
      .map((e) => ({
        ...(e.exerciseId ? { exerciseId: e.exerciseId } : {}),
        exerciseName: e.name,
        isCompleted: inProgress ? e.isCompleted : true,
        sets: e.sets
          .filter((st) => (inProgress ? st.done || isValidSetDraft(st) : st.done))
          .map((st) => ({ setType: st.setType, reps: Number(st.reps), weightKg: toNum(st.kg) })),
      }))
      .filter((e) => e.sets.length);
    if (!title.trim()) return setFormError("Nhập tiêu đề buổi tập.");
    if (!payloadExercises.length)
      return setFormError(
        inProgress
          ? "Cần ít nhất 1 hiệp có mức tạ (0–1000 kg) và số lần (1–500) để lưu buổi đang tập."
          : "Cần ít nhất 1 hiệp đã tích hoàn thành (✓) để lưu buổi tập.",
      );
    const minutes = duration.trim() ? Number(duration) : null;
    if (minutes !== null && (!Number.isInteger(minutes) || minutes < 1 || minutes > 600))
      return setFormError("Thời lượng là số phút từ 1 đến 600.");
    // Buổi COMPLETED luôn gửi performedAt hợp lệ (kể cả ghi bù ngày trước) để heatmap phục hồi UC14 tính đúng.
    let performedAt: string | null = null;
    if (!inProgress) {
      if (
        editingId &&
        editingPerformedAt &&
        performedOn === editingPerformedOn &&
        (!performedClock.trim() || performedClock.trim() === clockVN(editingPerformedAt))
      ) {
        performedAt = editingPerformedAt;
      } else {
        const at = resolvePerformedAt(performedOn, performedClock);
        if (!at.ok) return setFormError(at.error);
        performedAt = at.performedAt;
      }
    }
    saveLock.current = true;
    setSaving(true);
    try {
      const result = await saveWorkout(
        baseUrl,
        session,
        {
          title,
          performedOn,
          performedAt,
          status: sessionStatus,
          durationMinutes: minutes,
          notes: notes.trim() || null,
          exercises: payloadExercises,
        },
        editingId ?? undefined,
      );
      setSaved(result);
      resetForm();
      scroll.current?.scrollTo({ y: 0, animated: true });
      void loadLists();
    } catch (e) {
      setFormError(errorText(e));
    } finally {
      saveLock.current = false;
      setSaving(false);
    }
  }

  function edit(w: WorkoutSessionDto) {
    setEditingId(w.id);
    setEditingUpdatedAt(w.updatedAt);
    setEditingPerformedAt(w.performedAt ?? null);
    setEditingPerformedOn(w.performedOn);
    const nextStatus = w.status ?? "COMPLETED";
    setSessionStatus(nextStatus);
    setTitle(w.title);
    setPerformedOn(w.performedOn);
    setPerformedClock(w.performedAt ? clockVN(w.performedAt) : "");
    setDuration(w.durationMinutes ? String(w.durationMinutes) : "");
    setNotes(w.notes ?? "");
    setExercises(
      w.exercises.map((e) => ({
        key: uid(),
        exerciseId: e.exerciseId ?? null,
        workoutExerciseId: e.id,
        name: e.exerciseName,
        isCompleted: e.isCompleted ?? nextStatus !== "IN_PROGRESS",
        sets: e.sets.map((st) => ({
          key: uid(),
          setType: st.setType,
          kg: String(st.weightKg),
          reps: String(st.reps),
          done: nextStatus !== "IN_PROGRESS" ? true : (e.isCompleted ?? false),
        })),
      })),
    );
    setSaved(null);
    setTab("log");
    scroll.current?.scrollTo({ y: 0, animated: false });
  }

  async function remove(id: string) {
    if (confirmDelete !== id) return setConfirmDelete(id);
    setConfirmDelete(null);
    try {
      await deleteWorkout(baseUrl, session, id);
      if (editingId === id) resetForm();
      await loadLists();
    } catch (e) {
      setListError(errorText(e));
    }
  }

  const doneSets = exercises.flatMap((e) => e.sets.filter((st) => st.done));
  const liveVolume = doneSets.reduce((n, st) => n + Number(st.reps) * toNum(st.kg), 0);
  const best = saved?.newRecords.reduce<{ exerciseName: string; oneRepMax: number } | null>(
    (b, r) => (!b || r.oneRepMax > b.oneRepMax ? r : b),
    null,
  );

  return (
    <View style={s.root}>
      <View style={s.headerWrap}>
        <MobileBackHeader onBack={onBack} onNotifications={onNotifications} />
      </View>
      <ScrollView ref={scroll} contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
        <View style={s.header}>
          <Text style={s.h1}>Nhật ký tập luyện</Text>
        </View>
        {pendingPlan && (
          <View style={s.exercise} accessibilityLiveRegion="polite">
            <Text style={s.error}>Bạn đang có bản nháp buổi tập. Thay bằng {pendingPlan.title}?</Text>
            <Pressable accessibilityRole="button" disabled={saving} onPress={() => importPlan(pendingPlan)}>
              <Text style={s.link}>Thay bản nháp bằng ngày đã chọn</Text>
            </Pressable>
            <Pressable accessibilityRole="button" onPress={() => setPendingPlan(null)}>
              <Text style={s.link}>Giữ bản nháp hiện tại</Text>
            </Pressable>
          </View>
        )}
        {onOpenProgress && (
          <Pressable
            accessibilityRole="button"
            style={s.progressLink}
            onPress={onOpenProgress}
          >
            <Feather name="trending-up" size={17} color={C.lime} />
            <Text style={s.progressLinkText}>Tiến độ & Phục hồi</Text>
          </Pressable>
        )}
        {onOpenAssistant && (
          <Pressable accessibilityRole="button" style={s.progressLink} onPress={onOpenAssistant}>
            <Feather name="message-circle" size={17} color={C.lime} />
            <Text style={s.progressLinkText}>Hỏi Trợ lý tập luyện AI</Text>
          </Pressable>
        )}

        <View style={s.tabs}>
          {(
            [
              ["log", editingId ? "Sửa buổi tập" : "Buổi tập mới"],
              ["history", "Lịch sử"],
              ["records", "Kỷ lục PR"],
            ] as [Tab, string][]
          ).map(([id, label]) => (
            <Pressable
              key={id}
              accessibilityRole="tab"
              accessibilityState={{ selected: tab === id }}
              style={[s.tab, tab === id && s.tabOn]}
              onPress={() => setTab(id)}
            >
              <Text style={[s.tabText, tab === id && s.tabTextOn]}>{label}</Text>
            </Pressable>
          ))}
        </View>

        {saved && (
          <View
            style={[s.banner, best ? { backgroundColor: gold } : { backgroundColor: C.lime }]}
            accessibilityLiveRegion="polite"
            testID="save-result"
          >
            {best ? (
              <Text style={s.bannerTitle}>
                🏆 KỶ LỤC CÁ NHÂN MỚI (PR): {fmt(best.oneRepMax)} kg — {best.exerciseName}
              </Text>
            ) : (
              <Text style={s.bannerTitle}>Đã lưu buổi tập "{saved.title}"</Text>
            )}
            <Text style={s.bannerSub}>Tổng khối lượng: {fmt(saved.totalVolume)} kg</Text>
          </View>
        )}

        {tab === "log" && (
          <>
            <TextInput
              style={s.input}
              placeholder="Tiêu đề, ví dụ: Push Day - Ngực & Tay sau"
              placeholderTextColor={C.mutedOnDark}
              value={title}
              onChangeText={setTitle}
              maxLength={120}
              accessibilityLabel="Tiêu đề buổi tập"
            />
            <View style={s.row}>
              {([
                [0, "Hôm nay"],
                [1, "Hôm qua"],
                [2, "2 ngày trước"],
              ] as [number, string][]).map(([daysAgo, label]) => {
                const value = dayVN(daysAgo);
                const selected = performedOn === value;
                return (
                  <Pressable
                    key={label}
                    accessibilityRole="button"
                    accessibilityState={{ selected }}
                    accessibilityLabel={`Ngày tập: ${label}`}
                    style={[s.chip, selected && { backgroundColor: C.lime, borderColor: C.lime }]}
                    onPress={() => setPerformedOn(value)}
                  >
                    <Text style={[s.chipText, selected && { color: C.ink }]}>{label}</Text>
                  </Pressable>
                );
              })}
            </View>
            <View style={s.row}>
              <TextInput
                style={[s.input, { flex: 1 }]}
                value={performedOn}
                onChangeText={setPerformedOn}
                placeholder="YYYY-MM-DD"
                placeholderTextColor={C.mutedOnDark}
                accessibilityLabel="Ngày tập"
                maxLength={10}
              />
              {sessionStatus === "COMPLETED" && (
                <TextInput
                  style={[s.input, { flex: 1 }]}
                  value={performedClock}
                  onChangeText={setPerformedClock}
                  placeholder={performedOn === todayVN() ? "Giờ (mặc định: bây giờ)" : `Giờ, ví dụ ${clockVN()}`}
                  placeholderTextColor={C.mutedOnDark}
                  accessibilityLabel="Giờ tập (HH:mm)"
                  maxLength={5}
                />
              )}
              <TextInput
                style={[s.input, { flex: 1 }]}
                value={duration}
                onChangeText={setDuration}
                placeholder="Số phút"
                placeholderTextColor={C.mutedOnDark}
                keyboardType="number-pad"
                accessibilityLabel="Thời lượng (phút)"
                maxLength={3}
              />
            </View>
            <View style={s.row}>
              {([
                ["COMPLETED", "Đã hoàn thành"],
                ["IN_PROGRESS", "Đang tập"],
              ] as [WorkoutSessionStatus, string][]).map(([statusValue, label]) => (
                <Pressable
                  key={statusValue}
                  accessibilityRole="button"
                  accessibilityState={{ selected: sessionStatus === statusValue }}
                  style={[s.chip, sessionStatus === statusValue && { backgroundColor: C.lime, borderColor: C.lime }]}
                  onPress={() => {
                    setSessionStatus(statusValue);
                    if (statusValue === "IN_PROGRESS" && !editingId) {
                      setExercises((list) => list.map((e) => ({ ...e, isCompleted: e.sets.some((st) => st.done) })));
                    } else if (statusValue === "COMPLETED") {
                      setExercises((list) =>
                        list.map((e) => ({
                          ...e,
                          isCompleted: true,
                          sets: e.sets.map((st) => (st.done || isValidSetDraft(st) ? { ...st, done: true } : st)),
                        })),
                      );
                    }
                  }}
                >
                  <Text style={[s.chipText, sessionStatus === statusValue && { color: C.ink }]}>{label}</Text>
                </Pressable>
              ))}
            </View>
            {sessionStatus === "IN_PROGRESS" && (
              <Text style={s.hint}>Chế độ Đang tập cho phép lưu trước các bài chưa tích ✓ và dùng AI gợi ý đổi bài.</Text>
            )}

            <Text style={s.h2}>Thêm bài tập</Text>
            <Pressable
              accessibilityRole="button"
              style={s.pickerBtn}
              onPress={() => setPickerOpen(true)}
            >
              <Feather name="book-open" size={18} color={C.ink} />
              <Text style={s.pickerBtnText}>Chọn từ thư viện</Text>
            </Pressable>
            {catalogUnavailable && (
              <>
                <Text style={s.hint}>
                  Thư viện bài tập API chưa sẵn sàng — dùng tạm nhập tên bài dự phòng.
                </Text>
                <View style={s.row}>
                  <TextInput
                    style={[s.input, { flex: 1 }]}
                    value={customName}
                    onChangeText={setCustomName}
                    placeholder="Bài tập khác…"
                    placeholderTextColor={C.mutedOnDark}
                    accessibilityLabel="Tên bài tập khác"
                    maxLength={80}
                    onSubmitEditing={() => addExercise(customName)}
                  />
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Thêm bài tập"
                    style={s.addBtn}
                    onPress={() => addExercise(customName)}
                  >
                    <Feather name="plus" size={22} color={C.ink} />
                  </Pressable>
                </View>
              </>
            )}

            {exercises.map((ex) => (
              <View key={ex.key} style={s.exercise}>
                <View style={s.between}>
                  <View style={s.exerciseHeaderLeft}>
                    <Text style={s.exerciseName}>{ex.name}</Text>
                    <View
                      style={[
                        s.setProgressBadge,
                        ex.sets.filter((st) => st.done).length === ex.sets.length &&
                          ex.sets.length > 0 &&
                          s.setProgressDone,
                      ]}
                    >
                      <Text
                        style={[
                          s.setProgressText,
                          ex.sets.filter((st) => st.done).length === ex.sets.length &&
                            ex.sets.length > 0 &&
                            s.setProgressTextDone,
                        ]}
                      >
                        {ex.sets.filter((st) => st.done).length}/{ex.sets.length} hiệp xong
                      </Text>
                    </View>
                  </View>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Bỏ bài ${ex.name}`}
                    onPress={() => setExercises((l) => l.filter((e) => e.key !== ex.key))}
                  >
                    <Feather name="x" size={20} color={C.mutedOnDark} />
                  </Pressable>
                </View>
                {ex.prescription && <Text style={s.hint}>Kế hoạch: {ex.prescription}. Nhập kết quả thực tế; số giây không phải số lần.</Text>}
                {sessionStatus === "IN_PROGRESS" && (
                  <Pressable
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked: ex.isCompleted }}
                    style={[s.chip, { alignSelf: "flex-start" }, ex.isCompleted && { backgroundColor: C.lime, borderColor: C.lime }]}
                    onPress={() =>
                      setExercises((list) =>
                        list.map((item) => (item.key === ex.key ? { ...item, isCompleted: !item.isCompleted } : item)),
                      )
                    }
                  >
                    <Text style={[s.chipText, ex.isCompleted && { color: C.ink }]}>
                      {ex.isCompleted ? "Đã xong bài này" : "Đang tập bài này"}
                    </Text>
                  </Pressable>
                )}
                <Text style={s.hint}>W khởi động · R hiệp chính · D drop set · F tới thất bại</Text>
                <Pressable accessibilityRole="button" style={s.swapButton} onPress={() => {
                  if (editingId && ex.workoutExerciseId && sessionStatus === "IN_PROGRESS" && !ex.isCompleted) openSwap(ex);
                  else { setPickerReplacementKey(ex.key); setPickerOpen(true); }
                }}>
                  <Feather name="repeat" size={15} color={C.lime} />
                  <Text style={s.swapButtonText}>
                    {editingId && ex.workoutExerciseId && sessionStatus === "IN_PROGRESS" && !ex.isCompleted
                      ? "Không thể / không phù hợp tập bài này"
                      : !(editingId && ex.workoutExerciseId)
                        ? "Đổi bài từ thư viện (buổi nháp)"
                        : "Đổi bài từ thư viện"}
                  </Text>
                </Pressable>
                {!(editingId && ex.workoutExerciseId) ? (
                  <Text style={s.hint}>Lưu buổi ở trạng thái Đang tập để dùng AI gợi ý đổi bài thay thế khi kẹt máy hoặc không phù hợp.</Text>
                ) : sessionStatus !== "IN_PROGRESS" ? (
                  <Text style={s.hint}>Chỉ buổi tập Đang tập mới xin gợi ý đổi bài AI được; chuyển trạng thái sang Đang tập nếu muốn đổi.</Text>
                ) : ex.isCompleted ? (
                  <Text style={s.hint}>Bài đã đánh dấu hoàn thành; bỏ đánh dấu để xin gợi ý đổi bài AI.</Text>
                ) : null}
                {ex.sets.map((st, i) => {
                  const e1rm = epley(st.setType, toNum(st.kg), Number(st.reps));
                  return (
                    <View key={st.key} style={[s.setRow, st.done && s.setDone]}>
                      <Text style={s.setNo}>{i + 1}</Text>
                      <View style={s.typeGroup}>
                        {SET_TYPES.map(({ type, label }) => (
                          <Pressable
                            key={type}
                            accessibilityRole="button"
                            accessibilityLabel={`Hiệp ${i + 1}: ${label}`}
                            accessibilityState={{ selected: st.setType === type }}
                            style={[s.type, st.setType === type && s.typeOn]}
                            onPress={() => patchSet(ex.key, st.key, { setType: type })}
                          >
                            <Text style={[s.typeText, st.setType === type && s.typeTextOn]}>{type}</Text>
                          </Pressable>
                        ))}
                      </View>
                      <TextInput
                        style={s.num}
                        value={st.kg}
                        onChangeText={(kg) => patchSet(ex.key, st.key, { kg })}
                        placeholder="kg"
                        placeholderTextColor={C.mutedOnDark}
                        keyboardType="decimal-pad"
                        accessibilityLabel={`${ex.name} hiệp ${i + 1} mức tạ kg`}
                      />
                      <TextInput
                        style={s.num}
                        value={st.reps}
                        onChangeText={(reps) => patchSet(ex.key, st.key, { reps })}
                        placeholder="reps"
                        placeholderTextColor={C.mutedOnDark}
                        keyboardType="number-pad"
                        accessibilityLabel={`${ex.name} hiệp ${i + 1} số lần`}
                      />
                      <Pressable
                        accessibilityRole="checkbox"
                        accessibilityState={{ checked: st.done }}
                        accessibilityLabel={`Hoàn thành hiệp ${i + 1} ${ex.name}`}
                        style={[s.check, st.done && s.checkOn]}
                        onPress={() => toggleDone(ex, st)}
                      >
                        <Feather name="check" size={18} color={st.done ? C.ink : C.mutedOnDark} />
                      </Pressable>
                      {e1rm !== null && <Text style={s.e1rm}>Tối đa 1 lần ≈ {fmt(e1rm)}</Text>}
                    </View>
                  );
                })}
                <Pressable
                  accessibilityRole="button"
                  onPress={() =>
                    setExercises((l) =>
                      l.map((e) => (e.key === ex.key ? { ...e, sets: [...e.sets, newSet(e.sets.at(-1))] } : e)),
                    )
                  }
                >
                  <Text style={s.link}>+ Thêm hiệp</Text>
                </Pressable>
              </View>
            ))}

            <RestTimerBar runId={restRun} seconds={restSeconds} onSeconds={setRestSeconds} />

            <TextInput
              style={[s.input, { minHeight: 64 }]}
              value={notes}
              onChangeText={setNotes}
              placeholder="Ghi chú (không bắt buộc)"
              placeholderTextColor={C.mutedOnDark}
              multiline
              maxLength={1000}
              accessibilityLabel="Ghi chú"
            />
            <Text style={s.hint}>
              {doneSets.length} hiệp đã hoàn thành · Tổng khối lượng {fmt(liveVolume || 0)} kg. Chỉ hiệp đã tích ✓ được lưu.
            </Text>
            {formError ? (
              <Text style={s.error} accessibilityRole="alert">
                {formError}
              </Text>
            ) : null}
            <Pressable
              accessibilityRole="button"
              style={[s.primary, saving && { opacity: 0.6 }]}
              disabled={saving || !!pendingPlan}
              onPress={() => void submit()}
            >
              {saving ? (
                <ActivityIndicator color={C.ink} />
              ) : (
                <Text style={s.primaryText}>{editingId ? "Lưu thay đổi" : "Lưu buổi tập"}</Text>
              )}
            </Pressable>
            {editingId && (
              <Pressable accessibilityRole="button" onPress={resetForm}>
                <Text style={[s.link, { textAlign: "center" }]}>Hủy sửa</Text>
              </Pressable>
            )}
          </>
        )}

        {tab !== "log" && listError ? (
          <View>
            <Text style={s.error}>{listError}</Text>
            <Pressable accessibilityRole="button" onPress={() => void loadLists()}>
              <Text style={s.link}>Thử lại</Text>
            </Pressable>
          </View>
        ) : null}

        {tab === "history" && (
          <>
            {history && (
              <View style={s.statsGrid}>
                {[
                  [String(history.stats.sessionsThisMonth), "buổi trong tháng"],
                  [String(history.stats.totalMinutesThisMonth), "phút tập"],
                  [fmt(history.stats.totalVolumeThisMonth), "kg khối lượng"],
                  [String(history.stats.currentStreakDays), "ngày liên tiếp"],
                ].map(([v, l]) => (
                  <View key={l} style={s.stat}>
                    <Text style={s.statValue}>{v}</Text>
                    <Text style={s.statLabel}>{l}</Text>
                  </View>
                ))}
              </View>
            )}
            {!history && loadingList && <ActivityIndicator color={C.lime} />}
            {history?.items.length === 0 && <Text style={s.empty}>Chưa có buổi tập nào. Hãy ghi buổi đầu tiên!</Text>}
            {history?.items.map((w) => (
              <View key={w.id} style={s.historyItem}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityState={{ expanded: expanded === w.id }}
                  onPress={() => setExpanded(expanded === w.id ? null : w.id)}
                >
                  <View style={s.between}>
                    <Text style={s.exerciseName}>{w.title}</Text>
                    <View style={s.row}>
                      {w.status === "IN_PROGRESS" && <Text style={s.inProgressBadge}>Đang tập</Text>}
                      {w.newRecords.length > 0 && <Text style={s.prBadge}>🏆 PR</Text>}
                    </View>
                  </View>
                  <Text style={s.meta}>
                    {viDate(w.performedOn)}
                    {w.durationMinutes ? ` · ${w.durationMinutes} phút` : ""} · {fmt(w.totalVolume)} kg ·{" "}
                    {w.exercises.length} bài
                  </Text>
                </Pressable>
                {expanded === w.id && (
                  <View style={{ marginTop: 10, gap: 8 }}>
                    {w.exercises.map((e) => (
                      <View key={e.id}>
                        <Text style={s.subTitle}>{e.exerciseName}</Text>
                        {e.sets.map((st) => (
                          <Text key={st.id} style={s.meta}>
                            {st.setNumber}. [{st.setType}] {fmt(st.weightKg)} kg × {st.reps}
                            {st.estimated1RM !== null ? ` · Tối đa 1 lần ${fmt(st.estimated1RM)}` : ""}
                            {st.isPR ? " 🏆" : ""}
                          </Text>
                        ))}
                      </View>
                    ))}
                    {w.notes ? <Text style={s.meta}>Ghi chú: {w.notes}</Text> : null}
                    <View style={s.row}>
                      <Pressable accessibilityRole="button" style={s.chip} onPress={() => edit(w)}>
                        <Text style={s.chipText}>Sửa</Text>
                      </Pressable>
                      <Pressable
                        accessibilityRole="button"
                        style={[s.chip, confirmDelete === w.id && { backgroundColor: C.coral }]}
                        onPress={() => void remove(w.id)}
                      >
                        <Text style={[s.chipText, confirmDelete === w.id && { color: C.ink }]}>
                          {confirmDelete === w.id ? "Bấm lần nữa để xóa" : "Xóa"}
                        </Text>
                      </Pressable>
                    </View>
                  </View>
                )}
              </View>
            ))}
            {history && history.items.length < history.total && (
              <Pressable
                accessibilityRole="button"
                disabled={loadingList}
                onPress={() => void loadLists(history.page + 1)}
              >
                <Text style={[s.link, { textAlign: "center" }]}>{loadingList ? "Đang tải…" : "Tải thêm"}</Text>
              </Pressable>
            )}
          </>
        )}

        {tab === "records" && (
          <>
            {!records && loadingList && <ActivityIndicator color={C.lime} />}
            {records?.length === 0 && (
              <Text style={s.empty}>Chưa có kỷ lục. Ghi một hiệp R có tạ để tạo mốc cơ sở.</Text>
            )}
            {records?.map((r) => (
              <View key={r.exerciseName} style={[s.record, r.isPR && { borderColor: gold }]}>
                <View style={s.between}>
                  <Text style={s.exerciseName}>{r.exerciseName}</Text>
                  <Text style={r.isPR ? s.prBadge : s.baseBadge}>{r.isPR ? "🏆 PR" : "Mốc cơ sở"}</Text>
                </View>
                <Text style={s.recordValue}>{fmt(r.oneRepMax)} kg</Text>
                <Text style={s.meta}>
                  Sức mạnh tối đa ước tính từ {fmt(r.weightKg)} kg × {r.reps} · {viDate(r.achievedOn)}
                </Text>
              </View>
            ))}
            <Text style={s.hint}>Sức mạnh tối đa (1 lần nâng) theo công thức Epley: kg × (1 + reps/30), chỉ tính hiệp R có tạ.</Text>
          </>
        )}
      </ScrollView>
      {pickerOpen && (
        <Modal
          visible={pickerOpen}
          animationType="slide"
          onRequestClose={() => setPickerOpen(false)}
        >
          <SafeAreaProvider>
            <SafeAreaView style={s.root}>
              <ExerciseLibraryPanel
                baseUrl={baseUrl}
                session={session}
                onBack={() => setPickerOpen(false)}
                onOpenAssistant={onOpenAssistant}
                onSelectExercise={handlePickExercise}
                onCatalogUnavailable={markCatalogUnavailable}
                onCatalogAvailable={markCatalogAvailable}
              />
            </SafeAreaView>
          </SafeAreaProvider>
        </Modal>
      )}
      <Modal visible={!!swapTarget} animationType="slide" onRequestClose={() => { if (!swapBusy) setSwapTarget(null); }}>
        <SafeAreaProvider>
        <SafeAreaView style={s.root}>
        <View style={s.swapModal}>
          <View style={s.between}>
            <Text style={s.swapTitle}>Gợi ý đổi bài</Text>
            <Pressable accessibilityRole="button" accessibilityLabel="Đóng gợi ý đổi bài" disabled={swapBusy} onPress={() => setSwapTarget(null)}><Feather name="x" size={22} color="white" /></Pressable>
          </View>
          <Text style={s.swapMeta}>Bài hiện tại: {swapTarget?.name}</Text>
          {!swapResponse ? <ScrollView contentContainerStyle={{ gap: 14, paddingBottom: 24 }}>
            <Text style={s.label}>Lý do</Text>
            {([
              ["EQUIPMENT_OCCUPIED", "Thiết bị đang có người dùng"],
              ["EQUIPMENT_BROKEN", "Nghi thiết bị bị hỏng / lỗi"],
              ["PREFERENCE", "Muốn đổi sang bài tương đương khác"],
              ["DISCOMFORT", "Khó chịu nhẹ / không phù hợp vận động"],
            ] as [SwapReason, string][]).map(([value, label]) => <Pressable key={value} accessibilityRole="button" accessibilityState={{ selected: swapReason === value }} style={[s.reasonOption, swapReason === value && s.reasonSelected]} onPress={() => { setSwapReason(value); swapPending.current = null; }}><Text style={s.swapMeta}>{label}</Text></Pressable>)}
            {equipmentInstances.length > 0 ? <View style={{ gap: 6 }}>
              <Text style={s.label}>Thiết bị đang bị chiếm (không bắt buộc)</Text>
              {equipmentInstances.map((item) => {
                const selected = occupiedEquipmentIds.includes(item.id);
                return <Pressable key={item.id} accessibilityRole="checkbox" accessibilityState={{ checked: selected }} style={s.equipmentOption} onPress={() => { setOccupiedEquipmentIds((ids) => selected ? ids.filter((id) => id !== item.id) : [...ids, item.id]); swapPending.current = null; }}><Feather name={selected ? "check-square" : "square"} size={17} color={C.lime} /><Text style={s.swapMeta}>{item.name} · {item.zone} · {formatEquipmentInstanceStatus(item.status)}</Text></Pressable>;
              })}
            </View> : <Text style={s.hint}>Máy chủ chưa cung cấp danh sách thiết bị cụ thể; sẽ gửi danh sách rỗng.</Text>}
            <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: discomfortReported }} style={s.equipmentOption} onPress={() => { setDiscomfortReported((value) => !value); swapPending.current = null; }}><Feather name={discomfortReported ? "check-square" : "square"} size={17} color={discomfortReported ? "#FF9AA6" : C.lime} /><Text style={s.swapMeta}>Tôi đang đau hoặc khó chịu khi tập bài này</Text></Pressable>
            <View style={{ gap: 6 }}>
              <Text style={s.label}>Giới hạn vận động (nếu có, tự nạp từ lộ trình AI)</Text>
              <View style={s.row}>
                {LIMITATION_OPTIONS.map((item) => {
                  const selected = limitationCodes.includes(item.code);
                  return (
                    <Pressable
                      key={item.code}
                      accessibilityRole="checkbox"
                      accessibilityState={{ checked: selected }}
                      style={[s.chip, selected && { backgroundColor: C.lime, borderColor: C.lime }]}
                      onPress={() => {
                        setLimitationCodes((prev) =>
                          selected ? prev.filter((c) => c !== item.code) : [...prev, item.code],
                        );
                        swapPending.current = null;
                      }}
                    >
                      <Text style={[s.chipText, selected && { color: C.ink }]}>{item.label}</Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>
            {discomfortReported ? <Text style={s.safeHint}>Nếu đau hoặc khó chịu, hãy dừng bài tập và hỏi huấn luyện viên. Không cố tập xuyên cơn đau.</Text> : null}
            {swapNotice ? <Text accessibilityLiveRegion="polite" style={s.safeHint}>{swapNotice}</Text> : null}
            {swapError ? <Text accessibilityRole="alert" style={s.error}>{swapError}</Text> : null}
            <Pressable accessibilityRole="button" disabled={swapBusy} style={s.primary} onPress={() => void requestSuggestions()}>{swapBusy ? <ActivityIndicator color={C.ink} /> : <Text style={s.primaryText}>Xin gợi ý thay thế</Text>}</Pressable>
            {swapPending.current && swapError && (swapError.includes("Mất kết nối") || swapError.includes("tạm thời")) && <Pressable accessibilityRole="button" disabled={swapBusy} onPress={() => void requestSuggestions()}><Text style={s.link}>Thử lại cùng yêu cầu</Text></Pressable>}
          </ScrollView> : <ScrollView contentContainerStyle={{ gap: 12, paddingBottom: 24 }}>
            <Text style={s.hint}>Tối đa 3 lựa chọn do máy chủ đề xuất. Chưa có thay đổi nào được lưu.</Text>
            {swapResponse.options.map((option) => <View key={option.exerciseId} style={s.swapOption}>
              <Text style={s.swapOptionTitle}>{option.exerciseName}</Text>
              <View style={s.kvRow}>
                <Text style={s.kvLabel}>Nhóm cơ</Text>
                <Text style={s.kvValue}>{labelForMuscle(option.primaryMuscle)}</Text>
              </View>
              <View style={s.kvRow}>
                <Text style={s.kvLabel}>Kiểu chuyển động</Text>
                <Text style={s.kvValue}>{labelForMovement(option.movementPattern)}</Text>
              </View>
              <View style={s.kvRow}>
                <Text style={s.kvLabel}>Dụng cụ</Text>
                <Text style={s.kvValue}>{labelForEquipment(option.equipmentCode)}</Text>
              </View>
              <View style={s.kvRow}>
                <Text style={s.kvLabel}>Lý do gợi ý</Text>
                <Text style={s.kvValue}>{option.rationale}</Text>
              </View>
              <View style={s.kvRow}>
                <Text style={s.kvLabel}>Trạng thái thiết bị</Text>
                <Text style={s.kvValueSafe}>{option.equipmentAvailabilityNote}</Text>
              </View>
              <Pressable accessibilityRole="button" style={s.swapButton} onPress={() => { setSelectedSwap(option); setConfirmSwapOpen(true); }}><Text style={s.swapButtonText}>Chọn phương án này</Text></Pressable>
            </View>)}
            {swapNotice ? <Text accessibilityLiveRegion="polite" style={s.safeHint}>{swapNotice}</Text> : null}
            {swapError ? <Text accessibilityRole="alert" style={s.error}>{swapError}</Text> : null}
            {replacePending.current && swapError && (swapError.includes("Không nhận được") || swapError.includes("tạm thời")) ? <Pressable accessibilityRole="button" disabled={swapBusy} onPress={() => void confirmSwap()}><Text style={s.link}>Thử lại xác nhận cùng yêu cầu</Text></Pressable> : null}
            <Pressable accessibilityRole="button" disabled={swapBusy} onPress={() => { setSwapResponse(null); setSelectedSwap(null); swapPending.current = null; replacePending.current = null; }}><Text style={s.link}>Chọn lý do khác</Text></Pressable>
          </ScrollView>}
          <Modal transparent visible={confirmSwapOpen} animationType="fade" onRequestClose={() => setConfirmSwapOpen(false)}>
            <View style={s.confirmBackdrop}><View style={s.confirmDialog}>
              <Text style={s.swapTitle}>Xác nhận thay bài</Text>
              <Text style={s.swapMeta}>Bài “{swapTarget?.name}” sẽ được thay bằng “{selectedSwap?.exerciseName}” trong buổi tập đang diễn ra.</Text>
              <Text style={s.safeHint}>Chỉ thay đổi sau khi máy chủ xác nhận thành công.</Text>
              {swapError ? <Text accessibilityRole="alert" style={s.error}>{swapError}</Text> : null}
              <Pressable accessibilityRole="button" disabled={swapBusy} style={s.primary} onPress={() => void confirmSwap()}>{swapBusy ? <ActivityIndicator color={C.ink} /> : <Text style={s.primaryText}>Xác nhận thay bài</Text>}</Pressable>
              <Pressable accessibilityRole="button" disabled={swapBusy} onPress={() => setConfirmSwapOpen(false)}><Text style={s.link}>Quay lại xem lựa chọn</Text></Pressable>
            </View></View>
          </Modal>
        </View>
        </SafeAreaView>
        </SafeAreaProvider>
      </Modal>
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: "#121215" },
  headerWrap: {
    width: "100%",
    maxWidth: 720,
    alignSelf: "center",
    paddingHorizontal: 16,
    paddingTop: 4,
    paddingBottom: 4,
    backgroundColor: "#121215",
    borderBottomWidth: 1,
    borderBottomColor: "#222227",
    zIndex: 10,
  },
  content: { padding: 16, paddingTop: 12, paddingBottom: 40, width: "100%", maxWidth: 720, alignSelf: "center", gap: 12 },
  header: { flexDirection: "row", alignItems: "center", gap: 12, marginTop: 8 },
  back: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: "#242429",
    alignItems: "center",
    justifyContent: "center",
  },
  h1: { color: "white", fontSize: 24, fontWeight: "800", flexShrink: 1 },
  progressLink: { flexDirection: "row", alignItems: "center", gap: 8, alignSelf: "flex-start", paddingVertical: 8 },
  progressLinkText: { color: C.lime, fontWeight: "800" },
  swapButton: { flexDirection: "row", alignItems: "center", gap: 7, alignSelf: "flex-start", paddingHorizontal: 11, paddingVertical: 9, borderRadius: 12, borderWidth: 1, borderColor: "#57545F", backgroundColor: "#222128" },
  swapButtonText: { color: C.lime, fontWeight: "800", fontSize: 12 },
  swapModal: { flex: 1, padding: 18, paddingTop: 14, backgroundColor: "#121215", gap: 12 },
  swapTitle: { color: "white", fontSize: 21, fontWeight: "900" },
  swapMeta: { color: "#E3E1E9", fontSize: 13, lineHeight: 19 },
  reasonOption: { padding: 12, borderRadius: 12, borderWidth: 1, borderColor: "#403F49", backgroundColor: "#222128" },
  reasonSelected: { borderColor: C.lime, backgroundColor: "#303728" },
  equipmentOption: { flexDirection: "row", alignItems: "center", gap: 9, paddingVertical: 8 },
  safeHint: { color: "#FFE2A0", fontSize: 13, lineHeight: 19, padding: 10, backgroundColor: "#352D20", borderRadius: 10 },
  swapOption: { gap: 8, padding: 13, borderRadius: 15, borderWidth: 1, borderColor: "#3E3D47", backgroundColor: "#222128" },
  swapOptionTitle: { color: C.lime, fontWeight: "900", fontSize: 17 },
  confirmBackdrop: { flex: 1, backgroundColor: "#000A", justifyContent: "center", padding: 22 },
  confirmDialog: { padding: 18, borderRadius: 20, backgroundColor: "#24232B", gap: 12, borderWidth: 1, borderColor: "#4A4853" },
  h2: { color: "white", fontSize: 17, fontWeight: "800", marginTop: 6 },
  label: { color: "#C4C2CC", fontSize: 12, fontWeight: "800" },
  tabs: { flexDirection: "row", backgroundColor: "#1E1E24", borderRadius: 16, padding: 4, gap: 4 },
  tab: { flex: 1, paddingVertical: 10, borderRadius: 12, alignItems: "center" },
  tabOn: { backgroundColor: C.lime },
  tabText: { color: "#B9B8C3", fontWeight: "700", fontSize: 13 },
  tabTextOn: { color: C.ink },
  banner: { borderRadius: 18, padding: 16, gap: 4 },
  bannerTitle: { color: C.ink, fontWeight: "900", fontSize: 16 },
  bannerSub: { color: C.inkSoft, fontWeight: "600" },
  input: {
    backgroundColor: "#1E1E24",
    borderWidth: 1,
    borderColor: C.strokeDark,
    color: "white",
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
  },
  row: { flexDirection: "row", gap: 8, alignItems: "center", flexWrap: "wrap" },
  wrap: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  between: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 8 },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 999,
    backgroundColor: "#26262E",
    borderWidth: 1,
    borderColor: C.strokeDark,
    minHeight: 40,
    justifyContent: "center",
  },
  chipOn: { backgroundColor: C.lime, borderColor: C.lime },
  chipText: { color: "white", fontWeight: "700", fontSize: 13 },
  chipTextOn: { color: C.ink },
  addBtn: {
    width: 48,
    height: 48,
    borderRadius: 14,
    backgroundColor: C.lime,
    alignItems: "center",
    justifyContent: "center",
  },
  exercise: { backgroundColor: "#1B1B22", borderRadius: 20, padding: 14, gap: 8, borderWidth: 1, borderColor: C.strokeDark },
  exerciseName: { color: "white", fontSize: 17, fontWeight: "800", flexShrink: 1 },
  exerciseHeaderLeft: { flex: 1, flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 8 },
  setProgressBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
    backgroundColor: "#26262E",
    borderWidth: 1,
    borderColor: C.strokeDark,
  },
  setProgressDone: { backgroundColor: "#2B3320", borderColor: "#5E7A32" },
  setProgressText: { color: "#B9B8C3", fontSize: 11, fontWeight: "700" },
  setProgressTextDone: { color: C.lime },
  hint: { color: C.mutedOnDark, fontSize: 12 },
  setRow: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 5,
    padding: 6,
    borderRadius: 14,
    backgroundColor: "#22222A",
  },
  setDone: { backgroundColor: "#2B3320" },
  setNo: { color: C.mutedOnDark, fontWeight: "800", width: 14, textAlign: "center" },
  typeGroup: { flexDirection: "row", gap: 3 },
  type: {
    width: 29,
    height: 36,
    borderRadius: 10,
    backgroundColor: "#2E2E38",
    alignItems: "center",
    justifyContent: "center",
  },
  typeOn: { backgroundColor: C.lavender },
  typeText: { color: "#B9B8C3", fontWeight: "800" },
  typeTextOn: { color: C.ink },
  num: {
    width: 54,
    height: 40,
    borderRadius: 10,
    backgroundColor: "#121215",
    color: "white",
    textAlign: "center",
    fontSize: 15,
    borderWidth: 1,
    borderColor: C.strokeDark,
  },
  check: {
    width: 38,
    height: 38,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: C.strokeDark,
    alignItems: "center",
    justifyContent: "center",
  },
  checkOn: { backgroundColor: C.lime, borderColor: C.lime },
  e1rm: { color: C.lime, fontSize: 12, fontWeight: "700", width: "100%", paddingLeft: 24 },
  link: { color: C.lime, fontWeight: "800", paddingVertical: 10 },
  timer: { backgroundColor: C.lavender, borderRadius: 20, padding: 14, gap: 10 },
  timerLabel: { color: C.ink, fontWeight: "800", flexShrink: 1 },
  timerClock: { color: C.ink, fontWeight: "900", fontSize: 32, fontVariant: ["tabular-nums"] },
  error: { color: "#FF9AA6", fontSize: 14 },
  errorDark: { color: "#7C2424", fontSize: 14 },
  primary: {
    backgroundColor: C.lime,
    borderRadius: 16,
    minHeight: 54,
    alignItems: "center",
    justifyContent: "center",
  },
  primaryText: { color: C.ink, fontWeight: "900", fontSize: 16 },
  statsGrid: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  stat: { flexGrow: 1, flexBasis: "45%", backgroundColor: C.lilac, borderRadius: 18, padding: 14 },
  statValue: { color: C.ink, fontSize: 24, fontWeight: "900" },
  statLabel: { color: C.inkSoft, fontSize: 12, fontWeight: "600" },
  empty: { color: C.mutedOnDark, textAlign: "center", paddingVertical: 24 },
  historyItem: { backgroundColor: "#1B1B22", borderRadius: 18, padding: 14, borderWidth: 1, borderColor: C.strokeDark },
  meta: { color: "#B9B8C3", fontSize: 13, marginTop: 2 },
  metaDark: { color: "#3A3550", fontSize: 13 },
  subTitle: { color: "white", fontWeight: "700", marginTop: 4 },
  prBadge: {
    color: C.ink,
    backgroundColor: gold,
    fontWeight: "900",
    fontSize: 12,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    overflow: "hidden",
  },
  inProgressBadge: {
    color: C.ink,
    backgroundColor: C.lavender,
    fontWeight: "900",
    fontSize: 12,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    overflow: "hidden",
  },
  baseBadge: {
    color: "white",
    backgroundColor: "#3B3B42",
    fontWeight: "700",
    fontSize: 12,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    overflow: "hidden",
  },
  record: { backgroundColor: "#1B1B22", borderRadius: 18, padding: 16, borderWidth: 1, borderColor: C.strokeDark, gap: 4 },
  recordValue: { color: C.lime, fontSize: 30, fontWeight: "900" },
  card: { borderRadius: 25, padding: 20, gap: 10 },
  cardTitle: { color: "#191622", fontWeight: "800", fontSize: 23 },
  big: { color: C.ink, fontSize: 44, fontWeight: "900" },
  bigUnit: { fontSize: 16, fontWeight: "700" },
  darkPill: { backgroundColor: C.ink, borderRadius: 14, paddingVertical: 12, alignItems: "center", marginTop: 4 },
  darkPillText: { color: C.lime, fontWeight: "800" },
  pickerBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: C.lime,
    borderRadius: 14,
    paddingVertical: 13,
  },
  pickerBtnText: { color: C.ink, fontWeight: "800", fontSize: 15 },
  kvRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: 12,
  },
  kvLabel: { color: C.mutedOnDark, fontSize: 13, lineHeight: 19 },
  kvValue: {
    flexShrink: 1,
    textAlign: "right",
    color: C.softGray,
    fontSize: 13,
    fontWeight: "600",
    lineHeight: 19,
  },
  kvValueSafe: {
    flexShrink: 1,
    textAlign: "right",
    color: C.lime,
    fontSize: 13,
    fontWeight: "600",
    lineHeight: 19,
  },
});
