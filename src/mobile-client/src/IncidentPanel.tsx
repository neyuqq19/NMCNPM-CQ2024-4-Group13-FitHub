import React, { useEffect, useRef, useState } from "react";
import {
  Image,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import * as Crypto from "expo-crypto";
import * as ImagePicker from "expo-image-picker";
import type {
  EquipmentIncidentType,
  EquipmentLookupDto,
  IncidentImageDto,
  IncidentPageDto,
  ReportedIncidentDto,
} from "@fithub/contracts";
import { MobileApiError } from "./api";
import {
  incidentDetail,
  incidentError,
  lookupEquipment,
  myIncidents,
  saveReport,
  saveSupplement,
  uploadImage,
  type IncidentConnection,
} from "./incidentApi";
import QrScanner from "./QrScanner";
import { C } from "./theme";

const kinds = {
  DAMAGE: "Hư hỏng cơ khí",
  ELECTRICAL: "Sự cố điện",
  NOISE: "Tiếng ồn bất thường",
  OTHER: "Khác",
} satisfies Record<EquipmentIncidentType, string>;
const statuses = {
  OPEN: "Đang mở",
  RESOLVED: "Đã xử lý",
  REJECTED: "Đã từ chối",
};
const equipmentStatuses = {
  OPERATIONAL: "Đang hoạt động",
  OUT_OF_ORDER: "Đang ngừng sử dụng",
  RETIRED: "Đã ngừng sử dụng vĩnh viễn",
};
const date = (value: string) => new Date(value).toLocaleString("vi-VN");

function Button({
  label,
  onPress,
  disabled,
  primary,
  selected,
}: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  primary?: boolean;
  selected?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!disabled, selected }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        s.button,
        (primary || selected) && s.primary,
        (pressed || disabled) && s.dim,
      ]}
    >
      <Text style={primary || selected ? s.dark : s.body}>{label}</Text>
    </Pressable>
  );
}

function Photo({
  connection,
  image,
  index,
}: {
  connection: IncidentConnection;
  image: IncidentImageDto;
  index: number;
}) {
  const [uri, setUri] = useState("");
  const [failed, setFailed] = useState(false);
  const [attempt, retry] = useState(0);
  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    setFailed(false);
    setUri("");
    async function read() {
      // React Native Web image elements cannot send a bearer header.
      const endpoint =
        connection.baseUrl.trim().replace(/\/+$/, "") +
        "/api/incidents/uploads/" +
        encodeURIComponent(image.id) +
        "/content";
      const response = await fetch(endpoint, {
        headers: { Authorization: "Bearer " + connection.token },
        signal: controller.signal,
      });
      if (!response.ok) throw new Error();
      const reader = new FileReader();
      reader.onload = () => {
        if (active && typeof reader.result === "string") setUri(reader.result);
      };
      reader.onerror = () => {
        if (active) setFailed(true);
      };
      reader.readAsDataURL(await response.blob());
    }
    void read().catch(() => {
      if (active) setFailed(true);
    });
    return () => {
      active = false;
      controller.abort();
    };
  }, [connection.baseUrl, connection.token, image.id, attempt]);
  if (failed)
    return (
      <Button
        label={"Tải lại ảnh " + (index + 1)}
        onPress={() => retry((n) => n + 1)}
      />
    );
  return uri ? (
    <Image
      accessibilityLabel={"Ảnh sự cố " + (index + 1)}
      source={{ uri }}
      resizeMode="contain"
      style={s.photo}
    />
  ) : (
    <Text style={s.muted}>Đang tải ảnh {index + 1}…</Text>
  );
}

type Attachment = {
  id: string;
  asset: ImagePicker.ImagePickerAsset;
  progress: number;
  uploaded?: IncidentImageDto;
  error?: string;
};

function Composer({
  connection,
  equipmentId,
  incident,
  onSaved,
  onConflict,
  onSubmitting,
}: {
  connection: IncidentConnection;
  equipmentId: string;
  incident?: ReportedIncidentDto;
  onSaved: (value: ReportedIncidentDto) => void;
  onConflict?: () => Promise<void>;
  onSubmitting: (value: boolean) => void;
}) {
  const [kind, setKind] = useState<EquipmentIncidentType>();
  const [description, setDescription] = useState("");
  const [photos, setPhotos] = useState<Attachment[]>([]);
  const [review, setReview] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const mutation = useRef<{ signature: string; id: string } | null>(null);
  const remaining = 3 - (incident?.images.length ?? 0);
  const needsText = !!incident || kind === "OTHER";
  function updatePhoto(id: string, patch: Partial<Attachment>) {
    setPhotos((old) => old.map((p) => (p.id === id ? { ...p, ...patch } : p)));
  }
  async function upload(photo: Attachment) {
    updatePhoto(photo.id, {
      progress: 0,
      error: undefined,
      uploaded: undefined,
    });
    try {
      const uploaded = await uploadImage(connection, photo.asset, (progress) =>
        updatePhoto(photo.id, { progress }),
      );
      updatePhoto(photo.id, { uploaded, progress: 100 });
    } catch (e) {
      updatePhoto(photo.id, { error: incidentError(e) });
    }
  }
  async function pick() {
    if (lock.current || photos.length >= remaining) return;
    lock.current = true;
    setBusy(true);
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        quality: 1,
      });
      if (result.canceled || !result.assets[0]) return;
      const photo = {
        id: Crypto.randomUUID(),
        asset: result.assets[0],
        progress: 0,
      };
      setPhotos((old) => [...old, photo]);
      await upload(photo);
    } catch (e) {
      setError(incidentError(e));
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  function preview() {
    setError("");
    if (!incident && !kind) return setError("Hãy chọn loại sự cố.");
    if (needsText && !description.trim())
      return setError("Hãy nhập mô tả trước khi tiếp tục.");
    setReview(true);
  }
  async function submit() {
    if (
      lock.current ||
      (!incident && !kind) ||
      (needsText && !description.trim())
    )
      return;
    lock.current = true;
    setBusy(true);
    setError("");
    try {
      onSubmitting(true);
      const imageIds = photos.flatMap((p) =>
        p.uploaded ? [p.uploaded.id] : [],
      );
      if (imageIds.length !== photos.length)
        throw new Error("Hãy tải xong các ảnh hoặc xóa ảnh lỗi.");
      const body = { description: description.trim(), imageIds };
      const signature = JSON.stringify([equipmentId, incident?.id, kind, body]);
      if (mutation.current?.signature !== signature)
        mutation.current = { signature, id: Crypto.randomUUID() };
      const request = { ...body, requestId: mutation.current.id };
      if (incident)
        onSaved(await saveSupplement(connection, incident.id, request));
      else if (kind)
        onSaved(
          await saveReport(connection, {
            ...request,
            equipmentId,
            incidentType: kind,
          }),
        );
    } catch (e) {
      if (
        onConflict &&
        e instanceof MobileApiError &&
        e.body.code === "INCIDENT_ALREADY_OPEN"
      ) {
        await onConflict();
      } else if (
        e instanceof MobileApiError &&
        e.body.code === "IMAGE_UNAVAILABLE"
      ) {
        setPhotos((old) =>
          old.map((p) => ({
            ...p,
            uploaded: undefined,
            error: "Ảnh đã hết hạn hoặc đã được sử dụng.",
          })),
        );
        setReview(false);
        setError("Hãy tải lại ảnh trước khi gửi.");
      } else setError(incidentError(e));
    } finally {
      lock.current = false;
      setBusy(false);
      onSubmitting(false);
    }
  }
  return (
    <View style={s.card}>
      <Text accessibilityRole="header" style={s.heading}>
        {review
          ? "Xem lại trước khi gửi"
          : incident
            ? "Bổ sung phiếu"
            : "Thông tin sự cố"}
      </Text>
      {!incident &&
        (review ? (
          <View style={[s.kvRow, s.kvRowDivider]}>
            <Text style={s.kvLabel}>Loại sự cố</Text>
            <Text style={s.kvValue}>{kind && kinds[kind]}</Text>
          </View>
        ) : (
          <>
            <Text style={s.label}>Loại sự cố</Text>
            <View style={s.row}>
              {(Object.keys(kinds) as EquipmentIncidentType[]).map((k) => (
                <Button
                  key={k}
                  label={kinds[k]}
                  selected={k === kind}
                  onPress={() => setKind(k)}
                />
              ))}
            </View>
          </>
        ))}
      {review ? (
        <View style={[s.kvRow, s.kvRowDivider]}>
          <Text style={s.kvLabel}>Mô tả</Text>
          <Text style={s.kvValue}>
            {description.trim() || "Không có mô tả bổ sung."}
          </Text>
        </View>
      ) : (
        <>
          <Text style={s.label}>
            {needsText ? "Mô tả (bắt buộc)" : "Mô tả (tùy chọn)"}
          </Text>
          <TextInput
            accessibilityLabel="Mô tả sự cố"
            multiline
            maxLength={1000}
            value={description}
            onChangeText={setDescription}
            style={[s.input, s.multiline]}
          />
        </>
      )}
      <Text style={s.label}>
        Ảnh đính kèm ({photos.length + (incident?.images.length ?? 0)}/3)
      </Text>
      {review && photos.length === 0 ? (
        <Text style={s.muted}>Không có ảnh đính kèm.</Text>
      ) : (
        <View style={s.photoGrid}>
          {photos.map((photo, i) => (
            <View key={photo.id} style={s.photoSlot}>
              <Image
                source={{ uri: photo.asset.uri }}
                style={s.slotImage}
                accessibilityLabel={"Ảnh đính kèm " + (i + 1)}
              />
              {!photo.uploaded && !photo.error && (
                <View style={s.slotOverlay}>
                  <Text style={s.slotOverlayText}>{photo.progress}%</Text>
                </View>
              )}
              {!!photo.error && (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={"Tải lại ảnh " + (i + 1)}
                  style={s.slotOverlay}
                  onPress={() => void upload(photo)}
                >
                  <Text style={s.slotRetryText}>Tải lại</Text>
                </Pressable>
              )}
              {!review && (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={"Xóa ảnh " + (i + 1)}
                  style={s.slotRemove}
                  onPress={() =>
                    setPhotos((old) => old.filter((p) => p.id !== photo.id))
                  }
                >
                  <Text style={s.slotRemoveText}>×</Text>
                </Pressable>
              )}
            </View>
          ))}
          {!review &&
            Array.from({ length: Math.max(0, remaining - photos.length) }).map(
              (_, idx) => (
                <Pressable
                  key={`add-${idx}`}
                  accessibilityRole="button"
                  accessibilityLabel="Thêm ảnh"
                  disabled={busy}
                  style={[s.photoSlot, s.photoAddSlot, busy && s.dim]}
                  onPress={() => void pick()}
                >
                  <Text style={s.photoAddPlus}>+</Text>
                  <Text style={s.photoAddText}>Thêm ảnh</Text>
                </Pressable>
              ),
            )}
        </View>
      )}
      {!review && remaining > 0 && (
        <Text style={s.muted}>JPEG, PNG hoặc WebP, tối đa 5 MiB mỗi ảnh.</Text>
      )}
      {!!error && (
        <Text accessibilityRole="alert" style={s.alert}>
          {error}
        </Text>
      )}
      <Button
        primary
        label={
          busy && review
            ? "Đang gửi…"
            : review
              ? "Xác nhận gửi"
              : "Xem lại thông tin"
        }
        disabled={busy || photos.some((p) => !p.uploaded)}
        onPress={review ? submit : preview}
      />
      {review && (
        <Button
          label="Chỉnh sửa"
          disabled={busy}
          onPress={() => setReview(false)}
        />
      )}
    </View>
  );
}

export function IncidentPanel(connection: IncidentConnection) {
  const [mode, setMode] = useState<"report" | "history">("report");
  const [code, setCode] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [scanner, setScanner] = useState(false);
  const [equipment, setEquipment] = useState<EquipmentLookupDto | null>(null);
  const [detail, setDetail] = useState<ReportedIncidentDto | null>(null);
  const [history, setHistory] = useState<IncidentPageDto | null>(null);
  const [page, setPage] = useState(1);
  const [supplement, setSupplement] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const lock = useRef(false);
  async function run(action: () => Promise<void>) {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await action();
    } catch (e) {
      setError(incidentError(e));
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  async function findOpen(device: EquipmentLookupDto) {
    setEquipment({ ...device, status: "OUT_OF_ORDER" });
    try {
      const matches = await myIncidents(connection, 1, device.id);
      if (matches.items[0]) {
        setDetail(matches.items[0]);
        setNotice("Thiết bị đã có phiếu đang mở của bạn.");
      } else
        setNotice(
          "Thiết bị đang ngừng sử dụng. Bạn chỉ có thể bổ sung phiếu do mình gửi.",
        );
    } catch (e) {
      setError(incidentError(e));
    }
  }
  function lookup(field: "code" | "qrPayload", value: string) {
    setScanner(false);
    void run(async () => {
      setEquipment(null);
      setDetail(null);
      setSupplement(false);
      const item = await lookupEquipment(connection, field, value.trim());
      setEquipment(item);
      if (item.status === "OUT_OF_ORDER") await findOpen(item);
    });
  }
  function loadHistory(next: number) {
    void run(async () => {
      setMode("history");
      setDetail(null);
      setSupplement(false);
      setPage(next);
      setHistory(null);
      setHistory(await myIncidents(connection, next));
    });
  }
  function reset() {
    setMode("report");
    setEquipment(null);
    setDetail(null);
    setSupplement(false);
    setCode("");
    setError("");
    setNotice("");
  }
  function saved(report: ReportedIncidentDto) {
    setDetail(report);
    setSupplement(false);
    if (equipment?.id === report.equipmentId)
      setEquipment({ ...equipment, status: "OUT_OF_ORDER" });
    setError("");
    setNotice(
      supplement
        ? "Đã ghi nhận thông tin bổ sung."
        : "Đã ghi nhận, thiết bị đang ngừng sử dụng.",
    );
  }
  const knownEquipment =
    equipment?.id === detail?.equipmentId ? equipment : null;
  return (
    <>
      <View style={s.row}>
        <Button
          label="Báo sự cố"
          selected={mode === "report"}
          disabled={busy || submitting}
          onPress={reset}
        />
        <Button
          label="Phiếu của tôi"
          selected={mode === "history"}
          disabled={busy || submitting}
          onPress={() => loadHistory(1)}
        />
      </View>
      {!!notice && (
        <Text accessibilityLiveRegion="polite" style={s.body}>
          {notice}
        </Text>
      )}
      {!!error && (
        <Text accessibilityRole="alert" style={s.alert}>
          {error}
        </Text>
      )}
      {busy && (
        <Text accessibilityLiveRegion="polite" style={s.muted}>
          Đang tải…
        </Text>
      )}
      {scanner && (
        <QrScanner
          onClose={() => setScanner(false)}
          onScan={(value) => lookup("qrPayload", value)}
        />
      )}
      {mode === "report" && !detail && (
        <View style={s.card}>
          <Text style={s.label}>Mã thiết bị</Text>
          <TextInput
            style={s.input}
            accessibilityLabel="Mã thiết bị"
            value={code}
            editable={!busy && !submitting}
            autoCapitalize="characters"
            autoCorrect={false}
            maxLength={100}
            onChangeText={(v) => {
              setCode(v);
              setEquipment(null);
              setError("");
              setNotice("");
            }}
          />
          <View style={s.row}>
            <Button
              primary
              disabled={!code.trim() || busy || submitting}
              label="Tra thiết bị"
              onPress={() => lookup("code", code)}
            />
            <Button
              label="Quét QR thiết bị"
              disabled={busy || submitting}
              onPress={() => setScanner(true)}
            />
          </View>
        </View>
      )}
      {mode === "report" && equipment && !detail && (
        <View style={s.card}>
          <Text style={s.heading}>{equipment.name}</Text>
          <Text style={s.body}>
            {equipment.code} · {equipment.zone}
          </Text>
          <Text style={s.body}>{equipmentStatuses[equipment.status]}</Text>
          {equipment.status === "OUT_OF_ORDER" && !!error && (
            <Button
              label="Tra lại phiếu đang mở"
              onPress={() => run(() => findOpen(equipment))}
            />
          )}
        </View>
      )}
      {mode === "report" && equipment?.status === "OPERATIONAL" && !detail && (
        <Composer
          key={equipment.id}
          connection={connection}
          equipmentId={equipment.id}
          onSaved={saved}
          onSubmitting={setSubmitting}
          onConflict={() => findOpen(equipment)}
        />
      )}
      {mode === "history" && !detail && !busy && (
        <View style={s.card}>
          <Text style={s.heading}>Lịch sử báo sự cố</Text>
          <Button
            label={error ? "Thử lại" : "Làm mới"}
            onPress={() => loadHistory(page)}
          />
          {history?.total === 0 && (
            <Text style={s.body}>Bạn chưa gửi phiếu sự cố nào.</Text>
          )}
          {history?.items.map((item) => (
            <Button
              key={item.id}
              label={
                (item.incidentType
                  ? kinds[item.incidentType]
                  : "Sự cố thiết bị") +
                " · " +
                statuses[item.status] +
                "\n" +
                date(item.reportedAt) +
                " · " +
                item.id
              }
              onPress={() =>
                run(async () =>
                  setDetail(await incidentDetail(connection, item.id)),
                )
              }
            />
          ))}
          {history && history.total > history.pageSize && (
            <View style={s.row}>
              <Button
                label="Trang trước"
                disabled={page <= 1}
                onPress={() => loadHistory(page - 1)}
              />
              <Text style={s.body}>
                Trang {page}/{Math.ceil(history.total / history.pageSize)}
              </Text>
              <Button
                label="Trang sau"
                disabled={page * history.pageSize >= history.total}
                onPress={() => loadHistory(page + 1)}
              />
            </View>
          )}
        </View>
      )}
      {detail && (
        <View style={s.card}>
          <Text style={s.heading}>Chi tiết phiếu</Text>
          <Text selectable style={s.body}>
            Mã phiếu · {detail.id}
          </Text>
          <Text style={s.body}>
            {knownEquipment
              ? [
                  knownEquipment.name,
                  knownEquipment.code,
                  knownEquipment.zone,
                ].join(" · ")
              : "ID thiết bị · " + detail.equipmentId}
          </Text>
          <Text style={s.body}>
            {statuses[detail.status]} · {date(detail.reportedAt)}
          </Text>
          {detail.incidentType && (
            <Text style={s.label}>{kinds[detail.incidentType]}</Text>
          )}
          <Text style={s.body}>{detail.description}</Text>
          {detail.images.map((img, i) => (
            <Photo key={img.id} connection={connection} image={img} index={i} />
          ))}
          {detail.supplements.map((note) => (
            <View key={note.id} style={s.attachment}>
              <Text style={s.label}>Bổ sung · {date(note.createdAt)}</Text>
              <Text style={s.body}>{note.description}</Text>
            </View>
          ))}
          {detail.resolvedAt && (
            <Text style={s.body}>Xử lý lúc {date(detail.resolvedAt)}</Text>
          )}
          {detail.resolutionNote && (
            <Text style={s.body}>{detail.resolutionNote}</Text>
          )}
          {detail.status === "OPEN" && !supplement && (
            <Button
              primary
              label="Bổ sung thông tin"
              onPress={() => {
                setSupplement(true);
                setNotice("");
              }}
            />
          )}
          {!supplement && (
            <Button
              label="Trở về lịch sử phiếu"
              onPress={() => loadHistory(mode === "history" ? page : 1)}
            />
          )}
        </View>
      )}
      {detail && supplement && (
        <Composer
          key={detail.id}
          equipmentId={detail.equipmentId}
          connection={connection}
          incident={detail}
          onSaved={saved}
          onSubmitting={setSubmitting}
        />
      )}
    </>
  );
}

const s = StyleSheet.create({
  card: { padding: 16, gap: 12, borderRadius: 18, backgroundColor: C.cardDark },
  row: { flexDirection: "row", alignItems: "center", flexWrap: "wrap", gap: 8 },
  button: {
    minHeight: 48,
    justifyContent: "center",
    alignItems: "center",
    padding: 12,
    borderRadius: 12,
    backgroundColor: C.strokeDark,
  },
  primary: { backgroundColor: C.lime },
  dim: { opacity: 0.6 },
  dark: { fontSize: 16, color: C.ink, fontWeight: "700" },
  body: { fontSize: 16, color: C.softGray, lineHeight: 23 },
  heading: { fontSize: 20, color: C.white, fontWeight: "700" },
  label: { fontSize: 16, color: C.white, fontWeight: "700" },
  muted: { color: C.mutedOnDark, fontSize: 15 },
  alert: { color: C.amber, fontSize: 16 },
  input: {
    minHeight: 48,
    padding: 12,
    borderWidth: 1,
    borderColor: C.mutedOnDark,
    borderRadius: 10,
    color: C.white,
    fontSize: 16,
  },
  multiline: { minHeight: 88, textAlignVertical: "top" },
  attachment: {
    gap: 8,
    paddingVertical: 8,
    borderTopWidth: 1,
    borderColor: C.strokeDark,
  },
  thumb: { width: 88, height: 88, borderRadius: 8 },
  photo: { width: "100%", height: 208, borderRadius: 8 },
  kvRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: 12,
    paddingVertical: 6,
  },
  kvRowDivider: {
    borderBottomWidth: 1,
    borderBottomColor: C.strokeDark,
    paddingBottom: 10,
  },
  kvLabel: { fontSize: 15, color: C.mutedOnDark, lineHeight: 22 },
  kvValue: {
    flexShrink: 1,
    textAlign: "right",
    fontSize: 15,
    color: C.white,
    fontWeight: "600",
    lineHeight: 22,
  },
  photoGrid: {
    flexDirection: "row",
    gap: 10,
  },
  photoSlot: {
    flex: 1,
    maxWidth: 108,
    aspectRatio: 1,
    borderRadius: 12,
    overflow: "hidden",
    backgroundColor: C.strokeDark,
    position: "relative",
  },
  slotImage: { width: "100%", height: "100%" },
  slotOverlay: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: "rgba(0,0,0,0.55)",
    alignItems: "center",
    justifyContent: "center",
  },
  slotOverlayText: { color: C.white, fontWeight: "700", fontSize: 13 },
  slotRetryText: { color: C.amber, fontWeight: "700", fontSize: 13 },
  slotRemove: {
    position: "absolute",
    top: 4,
    right: 4,
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: "rgba(0,0,0,0.7)",
    alignItems: "center",
    justifyContent: "center",
  },
  slotRemoveText: { color: C.white, fontSize: 15, fontWeight: "700", lineHeight: 18 },
  photoAddSlot: {
    backgroundColor: "transparent",
    borderWidth: 1,
    borderStyle: "dashed",
    borderColor: C.mutedOnDark,
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
  },
  photoAddPlus: { color: C.mutedOnDark, fontSize: 22, lineHeight: 24 },
  photoAddText: { color: C.mutedOnDark, fontSize: 12, fontWeight: "600" },
});
