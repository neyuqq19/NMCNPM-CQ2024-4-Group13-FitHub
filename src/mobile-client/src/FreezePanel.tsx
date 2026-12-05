import React, { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import type { FreezePeriodDto } from "@fithub/contracts";
import { freezeMyMembership, getMembershipFreezes } from "./api";
import { checkFreeze, FREEZE_MIN_DAYS, freezeDaysLeft, freezeEndsBefore, type FreezeInput } from "./freezeForm";
import { errorText } from "./notificationState";
import { C } from "./theme";
import type { MobileSession } from "./types";
import { dayVN, todayVN } from "./workoutTime";

const fmt = (day: string) => {
  const [y, m, d] = day.slice(0, 10).split("-");
  return `${d}/${m}/${y}`;
};

/**
 * UC05 — bảo lưu gói trên di động: chọn 7–30 ngày, ngày bắt đầu, lý do; xem lịch sử bảo lưu.
 * `canFreeze` = gói đủ điều kiện (ACTIVE, ≥ 6 tháng, còn ≥ 7 ngày bảo lưu) — chỉ ẩn form, lịch sử vẫn hiện.
 */
export function FreezePanel({
  baseUrl,
  session,
  membershipId,
  endsBefore,
  frozenDaysUsed,
  canFreeze,
  onFrozen,
}: {
  baseUrl: string;
  session: MobileSession;
  membershipId: string;
  endsBefore: string;
  frozenDaysUsed: number;
  canFreeze: boolean;
  onFrozen: (message: string) => Promise<void> | void;
}) {
  const left = freezeDaysLeft(frozenDaysUsed);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState<FreezeInput>({ days: String(FREEZE_MIN_DAYS), startsOn: todayVN(), reason: "" });
  const [formError, setFormError] = useState<{ field?: keyof FreezeInput; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [history, setHistory] = useState<FreezePeriodDto[] | null>(null);
  const [historyError, setHistoryError] = useState("");

  const loadHistory = useCallback(async () => {
    setHistoryError("");
    try {
      setHistory(await getMembershipFreezes(baseUrl, session, membershipId));
    } catch (e) {
      setHistoryError(errorText(e, "Không tải được lịch sử bảo lưu."));
    }
  }, [baseUrl, session.accessToken, membershipId]);
  useEffect(() => {
    void loadHistory();
  }, [loadHistory]);

  async function submit() {
    if (busy) return;
    const check = checkFreeze(form, { today: todayVN(), endsBefore: endsBefore.slice(0, 10), frozenDaysUsed });
    if (!check.ok) {
      setFormError({ field: check.field, text: check.error });
      return;
    }
    setBusy(true);
    setFormError(null);
    try {
      await freezeMyMembership(baseUrl, session, membershipId, check.body);
      const { days, startsOn } = check.body;
      setOpen(false);
      setForm({ days: String(FREEZE_MIN_DAYS), startsOn: todayVN(), reason: "" });
      await loadHistory();
      await onFrozen(
        `Đã bảo lưu ${days} ngày từ ${fmt(startsOn)} đến hết ${fmt(dayBefore(freezeEndsBefore(startsOn, days)))}.`,
      );
    } catch (e) {
      setFormError({ text: errorText(e, "Không thể thực hiện bảo lưu gói tập.") });
    } finally {
      setBusy(false);
    }
  }

  const set = (field: keyof FreezeInput) => (value: string) => {
    setForm((f) => ({ ...f, [field]: value }));
    if (formError?.field === field) setFormError(null);
  };
  const dayChips = [7, 14, 30].filter((d) => d <= left);
  const startChips: [string, string][] = [
    ["Hôm nay", todayVN()],
    ["Ngày mai", dayVN(-1)],
    ["Tuần sau", dayVN(-7)],
  ];

  return (
    <View style={s.card} testID="freeze-panel">
      <Text style={s.title}>Bảo lưu gói tập</Text>
      <Text style={s.hint}>
        Đã dùng {frozenDaysUsed}/30 ngày · còn {left} ngày. Mỗi lần {FREEZE_MIN_DAYS}–30 ngày.
      </Text>

      {canFreeze && !open && (
        <Pressable accessibilityRole="button" style={s.primary} onPress={() => setOpen(true)}>
          <Text style={s.primaryText}>Bảo lưu gói tập</Text>
        </Pressable>
      )}

      {canFreeze && open && (
        <View style={{ gap: 8, marginTop: 10 }}>
          <Text style={s.label}>Số ngày</Text>
          <View style={s.row}>
            {dayChips.map((d) => (
              <Chip key={d} label={`${d} ngày`} on={form.days === String(d)} onPress={() => set("days")(String(d))} />
            ))}
            <TextInput
              style={[s.input, s.small, formError?.field === "days" && s.inputBad]}
              value={form.days}
              onChangeText={set("days")}
              keyboardType="number-pad"
              maxLength={2}
              accessibilityLabel="Số ngày bảo lưu"
            />
          </View>

          <Text style={s.label}>Bắt đầu từ</Text>
          <View style={s.row}>
            {startChips.map(([label, day]) => (
              <Chip key={label} label={label} on={form.startsOn === day} onPress={() => set("startsOn")(day)} />
            ))}
          </View>
          <TextInput
            style={[s.input, formError?.field === "startsOn" && s.inputBad]}
            value={form.startsOn}
            onChangeText={set("startsOn")}
            placeholder="YYYY-MM-DD"
            placeholderTextColor={C.mutedOnDark}
            accessibilityLabel="Ngày bắt đầu bảo lưu"
          />

          <Text style={s.label}>Lý do</Text>
          <TextInput
            style={[s.input, { minHeight: 64, textAlignVertical: "top" }, formError?.field === "reason" && s.inputBad]}
            value={form.reason}
            onChangeText={set("reason")}
            placeholder="Ví dụ: đi công tác, chấn thương…"
            placeholderTextColor={C.mutedOnDark}
            multiline
            maxLength={1000}
            accessibilityLabel="Lý do bảo lưu"
          />

          {formError ? (
            <Text style={s.error} accessibilityLiveRegion="polite">
              {formError.text}
            </Text>
          ) : null}

          <View style={s.row}>
            <Pressable
              accessibilityRole="button"
              style={[s.primary, { flex: 1, marginTop: 0 }, busy && { opacity: 0.6 }]}
              disabled={busy}
              onPress={() => void submit()}
            >
              <Text style={s.primaryText}>{busy ? "Đang xử lý bảo lưu…" : "Xác nhận bảo lưu"}</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              style={s.ghost}
              disabled={busy}
              onPress={() => {
                setOpen(false);
                setFormError(null);
              }}
            >
              <Text style={s.ghostText}>Huỷ</Text>
            </Pressable>
          </View>
        </View>
      )}

      <Text style={[s.label, { marginTop: 14 }]}>Lịch sử bảo lưu</Text>
      {historyError ? (
        <View accessibilityLiveRegion="polite">
          <Text style={s.error}>{historyError}</Text>
          <Pressable accessibilityRole="button" onPress={() => void loadHistory()}>
            <Text style={s.retry}>Thử lại</Text>
          </Pressable>
        </View>
      ) : history === null ? (
        <ActivityIndicator color={C.lime} />
      ) : history.length === 0 ? (
        <Text style={s.hint}>Chưa có lần bảo lưu nào.</Text>
      ) : (
        history.map((f) => (
          <View key={f.id} style={s.item} testID="freeze-history-item">
            <View style={{ flex: 1 }}>
              <Text style={s.itemTitle}>
                {fmt(f.startsOn)} → {fmt(dayBefore(f.endsBefore))} · {f.days} ngày
              </Text>
              <Text style={s.hint} numberOfLines={2}>
                {f.reason}
              </Text>
            </View>
            <Text style={[s.tag, f.status === "ACTIVE" && s.tagOn]}>
              {f.status === "ACTIVE" ? "Đang bảo lưu" : "Đã kết thúc"}
            </Text>
          </View>
        ))
      )}
    </View>
  );
}

function dayBefore(day: string) {
  return freezeEndsBefore(day.slice(0, 10), -1);
}

function Chip({ label, on, onPress }: { label: string; on: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: on }}
      style={[s.chip, on && s.chipOn]}
      onPress={onPress}
    >
      <Text style={[s.chipText, on && { color: C.ink }]}>{label}</Text>
    </Pressable>
  );
}

const s = StyleSheet.create({
  card: { backgroundColor: C.cardDark, borderRadius: 20, padding: 16, marginTop: 14 },
  title: { color: C.white, fontSize: 17, fontWeight: "800" },
  hint: { color: C.mutedOnDark, fontSize: 13, marginTop: 4 },
  label: { color: C.white, fontWeight: "700", fontSize: 14 },
  row: { flexDirection: "row", flexWrap: "wrap", gap: 8, alignItems: "center" },
  chip: { borderWidth: 1, borderColor: C.strokeDark, borderRadius: 16, paddingHorizontal: 12, paddingVertical: 7 },
  chipOn: { backgroundColor: C.lime, borderColor: C.lime },
  chipText: { color: C.white, fontWeight: "600", fontSize: 13 },
  input: {
    backgroundColor: C.surfaceDark,
    borderWidth: 1,
    borderColor: C.strokeDark,
    borderRadius: 12,
    color: C.white,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  small: { width: 64, textAlign: "center" },
  inputBad: { borderColor: C.coral },
  error: { color: C.coral, fontWeight: "600" },
  retry: { color: C.lime, fontWeight: "700", marginTop: 6 },
  primary: { backgroundColor: C.lime, borderRadius: 22, paddingVertical: 12, alignItems: "center", marginTop: 12 },
  primaryText: { color: C.ink, fontWeight: "800" },
  ghost: { paddingHorizontal: 16, paddingVertical: 12 },
  ghostText: { color: C.mutedOnDark, fontWeight: "700" },
  item: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: C.strokeDark,
  },
  itemTitle: { color: C.white, fontWeight: "700" },
  tag: { color: C.mutedOnDark, fontSize: 12, fontWeight: "700" },
  tagOn: { color: C.amber },
});
