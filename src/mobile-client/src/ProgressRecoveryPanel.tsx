import { useEffect, useMemo, useState } from "react";
import Feather from "@expo/vector-icons/Feather";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import Svg, { Circle, Line, Polyline, Text as SvgText } from "react-native-svg";
import type {
  ExerciseProgressDto,
  ExerciseProgressPointDto,
  MemberProgressResponse,
  RecoveryState,
} from "@fithub/contracts";
import { MobileApiError, getMyProgress } from "./api";
import { MobileBackHeader } from "./MobileBackHeader";
import { formatDateTimeVN } from "./dateFormat";
import { C } from "./theme";
import type { MobileSession } from "./types";

type DateRange = { from: string; to: string };
type Preset = 7 | 30 | 90;

function dateInVietnam(date = new Date()) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Ho_Chi_Minh",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const part = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((item) => item.type === type)?.value ?? "";
  return `${part("year")}-${part("month")}-${part("day")}`;
}

function shiftDate(day: string, offset: number) {
  const date = new Date(`${day}T00:00:00.000Z`);
  date.setUTCDate(date.getUTCDate() + offset);
  return date.toISOString().slice(0, 10);
}

function lastDays(days: Preset): DateRange {
  const to = dateInVietnam();
  return { from: shiftDate(to, 1 - days), to };
}

function isValidDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function formatKg(value: number) {
  return new Intl.NumberFormat("vi-VN", { maximumFractionDigits: 2 }).format(value);
}

function formatDate(value: string) {
  const date = new Date(`${value.slice(0, 10)}T00:00:00.000Z`);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("vi-VN", {
    timeZone: "Asia/Ho_Chi_Minh",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(date);
}

function isBaselinePoint(point: ExerciseProgressPointDto, index: number) {
  return point.isBaseline ?? (index === 0 && !point.isPR);
}

function progressError(error: unknown) {
  if (error instanceof MobileApiError) {
    if (error.body.code === "ABORTED") return null;
    if (error.status === 401) return "Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.";
    if (error.status === 403) return "Bạn không có quyền xem dữ liệu tiến độ này.";
    if (error.status === 404) return "API tiến độ & phục hồi chưa được tích hợp trên máy chủ (404).";
    if (error.body.code === "INVALID_RANGE") return "Khoảng ngày không hợp lệ. Hãy kiểm tra ngày bắt đầu và kết thúc.";
    if (error.body.code === "NETWORK_ERROR") return "Mất kết nối mạng. Hãy thử làm mới dữ liệu.";
    return error.body.message;
  }
  return error instanceof Error ? error.message : "Không thể tải dữ liệu tiến độ.";
}

const recoveryAppearance: Record<RecoveryState, { label: string; color: string; icon: React.ComponentProps<typeof Feather>["name"] }> = {
  RED: { label: "Chưa phục hồi (RED)", color: "#F16A72", icon: "alert-circle" },
  YELLOW: { label: "Đang phục hồi (YELLOW)", color: "#F2B84B", icon: "clock" },
  GREEN: { label: "Sẵn sàng (GREEN)", color: "#78B85A", icon: "check-circle" },
  NO_DATA: { label: "Chưa đủ dữ liệu (NO_DATA)", color: "#85838D", icon: "minus-circle" },
};

export function ProgressRecoveryPanel({
  baseUrl,
  session,
  onBack,
  onNotifications,
  backLabel,
}: {
  baseUrl: string;
  session: MobileSession;
  onBack: () => void;
  onNotifications?: () => void;
  backLabel?: string;
}) {
  const initialRange = useMemo(() => lastDays(30), []);
  const [range, setRange] = useState<DateRange>(initialRange);
  const [draftFrom, setDraftFrom] = useState(initialRange.from);
  const [draftTo, setDraftTo] = useState(initialRange.to);
  const [preset, setPreset] = useState<Preset | null>(30);
  const [rangeError, setRangeError] = useState("");
  const [data, setData] = useState<MemberProgressResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshKey, setRefreshKey] = useState(0);
  const [exerciseId, setExerciseId] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError(null);
    setData((current) => current ? { ...current, freshness: "STALE" } : current);
    getMyProgress(baseUrl, session, range, controller.signal)
      .then((response) => {
        if (controller.signal.aborted) return;
        setData(response);
        setExerciseId((current) =>
          current && response.exerciseProgress.some((exercise) => exercise.exerciseId === current)
            ? current
            : response.exerciseProgress[0]?.exerciseId ?? null,
        );
      })
      .catch((reason: unknown) => {
        if (controller.signal.aborted) return;
        const message = progressError(reason);
        if (!message) return;
        setError(message);
        if (reason instanceof MobileApiError && reason.status === 403) {
          setData(null);
        } else {
          setData((current) => current ? { ...current, freshness: "STALE" } : current);
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [baseUrl, session.accessToken, range.from, range.to, refreshKey]);

  const selectedExercise =
    data?.exerciseProgress.find((exercise) => exercise.exerciseId === exerciseId) ??
    data?.exerciseProgress[0] ??
    null;

  function selectPreset(days: Preset) {
    const next = lastDays(days);
    setRange(next);
    setDraftFrom(next.from);
    setDraftTo(next.to);
    setPreset(days);
    setRangeError("");
  }

  function applyRange() {
    if (!isValidDate(draftFrom) || !isValidDate(draftTo)) {
      setRangeError("Nhập ngày hợp lệ theo định dạng YYYY-MM-DD.");
      return;
    }
    if (draftFrom > draftTo) {
      setRangeError("Từ ngày phải nhỏ hơn hoặc bằng đến ngày.");
      return;
    }
    setRange({ from: draftFrom, to: draftTo });
    setPreset(null);
    setRangeError("");
  }

  function refresh() {
    setRefreshKey((current) => current + 1);
  }

  return (
    <View style={s.root}>
      <View style={s.headerWrap}>
        <MobileBackHeader onBack={onBack} onNotifications={onNotifications} backLabel={backLabel} />
      </View>
      <ScrollView contentContainerStyle={s.content}>
        <Text style={s.title}>Tiến độ & Phục hồi</Text>
        <Text style={s.subtitle}>Theo dõi sức mạnh và trạng thái nhóm cơ theo kỳ tập.</Text>

        <View style={s.card}>
          <Text style={s.sectionTitle}>Khoảng thời gian</Text>
          <View style={s.presets}>
            {([7, 30, 90] as const).map((days) => (
              <Pressable
                key={days}
                accessibilityRole="button"
                accessibilityState={{ selected: preset === days }}
                style={[s.preset, preset === days && s.presetSelected]}
                onPress={() => selectPreset(days)}
              >
                <Text style={[s.presetText, preset === days && s.presetTextSelected]}>
                  {days} ngày
                </Text>
              </Pressable>
            ))}
          </View>
          <View style={s.rangeRow}>
            <View style={s.dateField}>
              <Text style={s.label}>Từ ngày</Text>
              <TextInput
                accessibilityLabel="Từ ngày"
                style={s.dateInput}
                value={draftFrom}
                onChangeText={setDraftFrom}
                placeholder="YYYY-MM-DD"
                maxLength={10}
                autoCapitalize="none"
              />
            </View>
            <View style={s.dateField}>
              <Text style={s.label}>Đến ngày</Text>
              <TextInput
                accessibilityLabel="Đến ngày"
                style={s.dateInput}
                value={draftTo}
                onChangeText={setDraftTo}
                placeholder="YYYY-MM-DD"
                maxLength={10}
                autoCapitalize="none"
              />
            </View>
          </View>
          <Pressable accessibilityRole="button" style={s.applyButton} onPress={applyRange}>
            <Text style={s.applyText}>Áp dụng kỳ</Text>
          </Pressable>
          {rangeError ? <Text accessibilityRole="alert" style={s.error}>{rangeError}</Text> : null}
        </View>

        {data?.freshness === "STALE" && (
          <View style={s.staleBanner} accessibilityLiveRegion="polite">
            <View style={{ flex: 1 }}>
              <Text style={s.staleTitle}>Dữ liệu cũ (STALE)</Text>
              <Text style={s.staleText}>asOf: {formatDateTimeVN(data.asOf)} (giờ Việt Nam).</Text>
              {error ? <Text style={s.staleText}>{error}</Text> : null}
            </View>
            <Pressable accessibilityRole="button" style={s.refreshButton} onPress={refresh}>
              <Feather name="refresh-cw" size={16} color={C.ink} />
              <Text style={s.refreshText}>Làm mới</Text>
            </Pressable>
          </View>
        )}
        {data?.freshness === "CURRENT" && (
          <View style={s.currentBanner} accessibilityLiveRegion="polite">
            <Feather name="check-circle" size={17} color="#8DC86A" />
            <Text style={s.currentText}>
              Dữ liệu hiện tại (CURRENT) · asOf {formatDateTimeVN(data.asOf)} (giờ Việt Nam)
            </Text>
          </View>
        )}

        {!data && loading && <ActivityIndicator color={C.lime} style={{ marginVertical: 24 }} />}
        {data && loading && (
          <Text style={s.loadingText}>Đang tải dữ liệu cho khoảng ngày đã chọn…</Text>
        )}
        {!data && error && (
          <View style={s.errorCard}>
            <Feather name="alert-triangle" size={22} color="#F16A72" />
            <Text style={s.error}>{error}</Text>
            {!(error.includes("không có quyền") || error.includes("hết hạn")) && (
              <Pressable accessibilityRole="button" onPress={refresh}>
                <Text style={s.retry}>Thử lại</Text>
              </Pressable>
            )}
          </View>
        )}
        {data && error && data.freshness !== "STALE" ? (
          <View style={s.inlineError}>
            <Text style={s.error}>{error}</Text>
            <Pressable accessibilityRole="button" onPress={refresh}>
              <Text style={s.retry}>Làm mới</Text>
            </Pressable>
          </View>
        ) : null}

        {data && (
          <>
            <View style={s.card}>
              <View style={s.sectionHeading}>
                <Text style={s.sectionTitle}>Tiến độ 1RM ước tính</Text>
                <Text style={s.rangeMeta}>{formatDate(data.period.from)} – {formatDate(data.period.to)}</Text>
              </View>
              {data.exerciseProgress.length === 0 ? (
                <Text style={s.empty}>Chưa có dữ liệu 1RM trong kỳ này.</Text>
              ) : (
                <>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.exerciseChoices}>
                    {data.exerciseProgress.map((exercise) => (
                      <Pressable
                        key={exercise.exerciseId}
                        accessibilityRole="button"
                        accessibilityState={{ selected: selectedExercise?.exerciseId === exercise.exerciseId }}
                        style={[s.exerciseChoice, selectedExercise?.exerciseId === exercise.exerciseId && s.exerciseChoiceSelected]}
                        onPress={() => setExerciseId(exercise.exerciseId)}
                      >
                        <Text style={[s.exerciseChoiceText, selectedExercise?.exerciseId === exercise.exerciseId && s.exerciseChoiceTextSelected]}>
                          {exercise.exerciseName}
                        </Text>
                      </Pressable>
                    ))}
                  </ScrollView>
                  {selectedExercise && <ExerciseProgress exercise={selectedExercise} />}
                </>
              )}
            </View>

            <View style={s.card}>
              <Text style={s.sectionTitle}>Bản đồ phục hồi nhóm cơ</Text>
              {data.muscleRecovery.length === 0 ? (
                <Text style={s.empty}>Chưa có dữ liệu phục hồi trong kỳ này.</Text>
              ) : (
                <View style={s.recoveryList}>
                  {data.muscleRecovery.map((muscle) => (
                    <RecoveryCard key={muscle.muscleGroup.code} muscle={muscle} />
                  ))}
                </View>
              )}
              <Text style={s.disclaimer}>
                Trạng thái phục hồi là ước tính theo nhật ký tập, không phải chẩn đoán y tế.
              </Text>
            </View>
          </>
        )}
      </ScrollView>
    </View>
  );
}

function ExerciseProgress({ exercise }: { exercise: ExerciseProgressDto }) {
  const [tooltipIndex, setTooltipIndex] = useState<number | null>(null);
  const points = exercise.history;
  const selectedIndex = tooltipIndex ?? points.length - 1;
  const selectedPoint = points[selectedIndex];
  const selectedIsBaseline = selectedPoint ? isBaselinePoint(selectedPoint, selectedIndex) : false;

  return (
    <View style={s.progressContent}>
      <View style={s.prSummary}>
        <View>
          <Text style={s.label}>Kỷ lục trong kỳ</Text>
          {exercise.currentPRKg === null ? (
            <Text style={s.noPr}>Chưa có kỷ lục 1RM trong kỳ</Text>
          ) : (
            <Text style={s.prValue}>{formatKg(exercise.currentPRKg)} kg</Text>
          )}
        </View>
        <Feather name="trending-up" size={22} color={C.lime} />
      </View>
      {points.length ? (
        <>
          <ProgressChart points={points} onSelectPoint={setTooltipIndex} />
          {selectedPoint && (
            <Text style={s.tooltip} accessibilityLiveRegion="polite">
              {formatDate(selectedPoint.performedOn)} · {formatKg(selectedPoint.estimated1RMKg)} kg
              {selectedIsBaseline ? " · Mốc cơ sở" : selectedPoint.isPR ? " · PR" : ""}
            </Text>
          )}
          <ProgressTable points={points} />
        </>
      ) : (
        <Text style={s.empty}>Chưa có dữ liệu 1RM cho bài này trong kỳ.</Text>
      )}
    </View>
  );
}

function ProgressChart({
  points,
  onSelectPoint,
}: {
  points: ExerciseProgressPointDto[];
  onSelectPoint: (index: number) => void;
}) {
  const width = 330;
  const height = 196;
  const left = 48;
  const right = 12;
  const top = 14;
  const bottom = 32;
  const values = points.map((point) => point.estimated1RMKg);
  const min = Math.min(...values);
  const max = Math.max(...values);
  const padding = max === min ? Math.max(Math.abs(max) * 0.08, 1) : (max - min) * 0.15;
  const low = min - padding;
  const high = max + padding;
  const chartWidth = width - left - right;
  const chartHeight = height - top - bottom;
  const xAt = (index: number) => points.length === 1
    ? left + chartWidth / 2
    : left + (index / (points.length - 1)) * chartWidth;
  const yAt = (value: number) => top + ((high - value) / (high - low)) * chartHeight;
  const polylinePoints = points.map((point, index) => `${xAt(index)},${yAt(point.estimated1RMKg)}`).join(" ");
  const gridValues = [high, (high + low) / 2, low];
  return (
    <View style={s.chartWrap}>
      <Text style={s.chartAxisLabel}>1RM (kg)</Text>
      <Svg width="100%" height={height} viewBox={`0 0 ${width} ${height}`} testID="progress-1rm-chart" accessibilityLabel={`Biểu đồ 1RM của ${points.length} mốc`}>
        {gridValues.map((value, index) => {
          const y = top + index * (chartHeight / 2);
          return (
            <g key={index}>
              <Line x1={left} y1={y} x2={width - right} y2={y} stroke="#383740" strokeDasharray="3 4" />
              <SvgText x={left - 6} y={y + 4} fill="#AAA9B2" fontSize="10" textAnchor="end">
                {formatKg(value)}
              </SvgText>
            </g>
          );
        })}
        <Line x1={left} y1={top} x2={left} y2={height - bottom} stroke="#6F6D78" />
        <Line x1={left} y1={height - bottom} x2={width - right} y2={height - bottom} stroke="#6F6D78" />
        {points.length > 1 && <Polyline points={polylinePoints} fill="none" stroke={C.lime} strokeWidth="3" />}
        {points.map((point, index) => (
          <Circle
            key={`${point.performedOn}-${index}`}
            cx={xAt(index)}
            cy={yAt(point.estimated1RMKg)}
            r={point.isPR ? 7 : 5}
            fill={point.isPR ? "#F3C969" : isBaselinePoint(point, index) ? "#BDA8FF" : C.lime}
            stroke="#17171B"
            strokeWidth="2"
            accessible
            accessibilityLabel={`${formatDate(point.performedOn)}, ${formatKg(point.estimated1RMKg)} kg${isBaselinePoint(point, index) ? ", mốc cơ sở" : ""}${point.isPR ? ", kỷ lục cá nhân" : ""}`}
            onPress={() => onSelectPoint(index)}
          />
        ))}
        {points.map((point, index) => (
          <SvgText key={`date-${point.performedOn}-${index}`} x={xAt(index)} y={height - 10} fill="#AAA9B2" fontSize="9" textAnchor="middle">
            {point.performedOn.slice(5)}
          </SvgText>
        ))}
      </Svg>
      <View style={s.legendRow}>
        <Text style={s.legend}><Text style={{ color: "#BDA8FF" }}>●</Text> Mốc cơ sở</Text>
        <Text style={s.legend}><Text style={{ color: "#F3C969" }}>●</Text> Kỷ lục PR</Text>
      </View>
    </View>
  );
}

function ProgressTable({ points }: { points: ExerciseProgressPointDto[] }) {
  return (
    <View style={s.table} testID="progress-1rm-table" role="table" accessibilityLabel="Bảng dữ liệu tiến độ 1RM">
      <View style={[s.tableRow, s.tableHeader]} role="row">
        <Text style={[s.tableCell, s.tableHeaderText]} role="columnheader">Ngày</Text>
        <Text style={[s.tableCell, s.tableHeaderText]} role="columnheader">1RM ước tính</Text>
        <Text style={[s.tableCell, s.tableHeaderText]} role="columnheader">Mốc</Text>
      </View>
      {points.map((point, index) => (
        <View key={`${point.performedOn}-${index}`} style={s.tableRow} role="row">
          <Text style={s.tableCell} role="cell">{formatDate(point.performedOn)}</Text>
          <Text style={s.tableCell} role="cell">{formatKg(point.estimated1RMKg)} kg</Text>
          <Text style={s.tableCell} role="cell">
            {isBaselinePoint(point, index) ? "Mốc cơ sở" : point.isPR ? "PR" : "—"}
          </Text>
        </View>
      ))}
    </View>
  );
}

function RecoveryCard({ muscle }: { muscle: MemberProgressResponse["muscleRecovery"][number] }) {
  const appearance = recoveryAppearance[muscle.recoveryState];
  return (
    <View style={s.recoveryCard}>
      <View style={s.recoveryTop}>
        <Text style={s.muscleName}>{muscle.muscleGroup.label}</Text>
        <View style={[s.stateBadge, { backgroundColor: `${appearance.color}22`, borderColor: appearance.color }]}>
          <Feather name={appearance.icon} size={15} color={appearance.color} />
          <Text style={[s.stateText, { color: appearance.color }]}>{appearance.label}</Text>
        </View>
      </View>
      <Text style={s.recoveryMeta}>{muscle.hardSetsLast72h} hiệp nặng trong 72 giờ</Text>
      <Text style={s.recoveryMeta}>
        {muscle.lastHardSetAt
          ? `Hiệp nặng gần nhất: ${formatDateTimeVN(muscle.lastHardSetAt)} (giờ Việt Nam)`
          : "Chưa ghi nhận hiệp nặng gần đây."}
      </Text>
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: "#121215" },
  headerWrap: { width: "100%", maxWidth: 720, alignSelf: "center", paddingHorizontal: 16 },
  content: { padding: 16, paddingTop: 4, paddingBottom: 40, width: "100%", maxWidth: 720, alignSelf: "center", gap: 14 },
  title: { color: "white", fontSize: 27, fontWeight: "900" },
  subtitle: { color: C.mutedOnDark, fontSize: 14, marginTop: -8 },
  card: { backgroundColor: "#1B1B22", borderRadius: 20, padding: 16, gap: 12, borderWidth: 1, borderColor: "#2D2C34" },
  sectionTitle: { color: "white", fontSize: 18, fontWeight: "800" },
  sectionHeading: { gap: 4 },
  rangeMeta: { color: C.mutedOnDark, fontSize: 12 },
  presets: { flexDirection: "row", gap: 8 },
  preset: { flex: 1, minHeight: 42, alignItems: "center", justifyContent: "center", backgroundColor: "#28272F", borderRadius: 13, borderWidth: 1, borderColor: "#3A3943" },
  presetSelected: { backgroundColor: C.lime, borderColor: C.lime },
  presetText: { color: "white", fontWeight: "700" },
  presetTextSelected: { color: C.ink },
  rangeRow: { flexDirection: "row", gap: 10 },
  dateField: { flex: 1, gap: 5 },
  label: { color: C.mutedOnDark, fontSize: 12, fontWeight: "700" },
  dateInput: { minHeight: 44, paddingHorizontal: 10, borderWidth: 1, borderColor: "#3A3943", borderRadius: 12, backgroundColor: "#121215", color: "white", fontSize: 13 },
  applyButton: { minHeight: 44, alignItems: "center", justifyContent: "center", backgroundColor: C.lime, borderRadius: 12 },
  applyText: { color: C.ink, fontWeight: "900" },
  staleBanner: { flexDirection: "row", alignItems: "center", gap: 12, padding: 14, borderRadius: 16, backgroundColor: "#44361F", borderWidth: 1, borderColor: "#8D7138" },
  staleTitle: { color: "#F4CD76", fontWeight: "900", fontSize: 15 },
  staleText: { color: "#F5E8C5", fontSize: 12, marginTop: 3 },
  currentBanner: { flexDirection: "row", alignItems: "center", gap: 8, padding: 12, borderRadius: 14, backgroundColor: "#222D21", borderWidth: 1, borderColor: "#42653A" },
  currentText: { flex: 1, color: "#CBE5BD", fontSize: 12, fontWeight: "700" },
  refreshButton: { flexDirection: "row", alignItems: "center", gap: 6, borderRadius: 10, paddingHorizontal: 10, paddingVertical: 9, backgroundColor: C.lime },
  refreshText: { color: C.ink, fontSize: 12, fontWeight: "800" },
  error: { color: "#FF9AA6", fontSize: 13 },
  errorCard: { alignItems: "center", gap: 10, padding: 18, backgroundColor: "#291D22", borderRadius: 16 },
  loadingText: { color: C.mutedOnDark, fontSize: 12, textAlign: "center" },
  inlineError: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 10, padding: 12, backgroundColor: "#291D22", borderRadius: 12 },
  retry: { color: C.lime, fontWeight: "800", paddingVertical: 6 },
  empty: { color: C.mutedOnDark, textAlign: "center", paddingVertical: 20, lineHeight: 21 },
  exerciseChoices: { gap: 8, paddingRight: 8 },
  exerciseChoice: { paddingHorizontal: 13, paddingVertical: 10, borderRadius: 999, backgroundColor: "#292831", borderWidth: 1, borderColor: "#45434E" },
  exerciseChoiceSelected: { backgroundColor: C.lime, borderColor: C.lime },
  exerciseChoiceText: { color: "white", fontSize: 13, fontWeight: "700" },
  exerciseChoiceTextSelected: { color: C.ink },
  progressContent: { gap: 12 },
  prSummary: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", padding: 13, backgroundColor: "#25242C", borderRadius: 14 },
  noPr: { color: "#D1CED8", fontSize: 14, fontWeight: "700", marginTop: 5 },
  prValue: { color: C.lime, fontSize: 25, fontWeight: "900", marginTop: 1 },
  chartWrap: { paddingVertical: 4 },
  tooltip: { color: "white", textAlign: "center", fontWeight: "800", marginTop: -5 },
  chartAxisLabel: { color: C.mutedOnDark, fontSize: 10, marginBottom: -8, paddingLeft: 4 },
  legendRow: { flexDirection: "row", justifyContent: "center", gap: 20, marginTop: -3 },
  legend: { color: C.mutedOnDark, fontSize: 11 },
  table: { borderWidth: 1, borderColor: "#393842", borderRadius: 12, overflow: "hidden" },
  tableRow: { flexDirection: "row", minHeight: 40, alignItems: "center", borderTopWidth: 1, borderTopColor: "#35343D" },
  tableHeader: { backgroundColor: "#292831", borderTopWidth: 0 },
  tableCell: { flex: 1, color: "#E9E7EF", paddingHorizontal: 8, paddingVertical: 7, fontSize: 11 },
  tableHeaderText: { color: "#C9C6D2", fontWeight: "800" },
  recoveryList: { gap: 9 },
  recoveryCard: { gap: 8, padding: 13, borderRadius: 15, backgroundColor: "#24232B", borderWidth: 1, borderColor: "#383741" },
  recoveryTop: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 8 },
  muscleName: { color: "white", fontWeight: "800", fontSize: 16 },
  stateBadge: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 5, borderWidth: 1, borderRadius: 999, paddingHorizontal: 9, paddingVertical: 6 },
  stateText: { fontSize: 11, fontWeight: "800" },
  recoveryMeta: { color: "#C4C2CC", fontSize: 12, lineHeight: 17 },
  disclaimer: { color: C.mutedOnDark, fontSize: 12, lineHeight: 18, marginTop: 2 },
});
