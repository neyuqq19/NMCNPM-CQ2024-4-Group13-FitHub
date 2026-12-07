import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Image,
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
import { useVideoPlayer, VideoView } from "expo-video";
import type {
  ExerciseDetailDto,
  ExerciseFilterOptionsDto,
  ExerciseHistorySessionDto,
  ExerciseMediaDto,
  ExercisePageDto,
  ExerciseSummaryDto,
} from "@fithub/contracts";
import {
  getExerciseDetail,
  getExerciseFilters,
  getExerciseHistory,
  getExercises,
  MobileApiError,
} from "./api";
import {
  labelForEquipment,
  labelForEquipmentState,
  labelForMovement,
  equipmentStatusColor,
  formatEquipmentInstanceStatus,
  labelForMuscle,
} from "./exerciseLabels";
import { MobileBackHeader } from "./MobileBackHeader";
import { formatDateTimeVN } from "./dateFormat";
import { C } from "./theme";
import type { MobileSession } from "./types";

const PAGE_SIZE = 20;

type ExerciseApiError = { catalogUnavailable: boolean; message: string };

function formatApiError(e: unknown): ExerciseApiError {
  if (e instanceof MobileApiError) {
    if (e.status === 404) {
      return {
        catalogUnavailable: true,
        message: "API Thư viện bài tập chưa tích hợp trên máy chủ (404).",
      };
    }
    return {
      catalogUnavailable: e.body.code === "NETWORK_ERROR" || e.status >= 500,
      message: e.body.message,
    };
  }
  return {
    catalogUnavailable: true,
    message: e instanceof Error ? e.message : "Không thể tải dữ liệu thư viện bài tập.",
  };
}

function InlineVideoCard({ media }: { media: ExerciseMediaDto }) {
  const [failed, setFailed] = useState(false);
  const player = useVideoPlayer(media.url, (p) => {
    p.loop = false;
  });

  useEffect(() => {
    const sub = player.addListener("statusChange", ({ status }) => {
      if (status === "error") setFailed(true);
    });
    return () => sub.remove();
  }, [player]);

  if (failed) {
    return (
      <View style={s.mediaPlaceholder}>
        <Feather name="video-off" size={24} color={C.mutedOnDark} />
        <Text style={s.muted}>Không tải được video minh họa.</Text>
      </View>
    );
  }

  return (
    <View style={s.videoWrap}>
      <VideoView
        player={player}
        style={s.video}
        nativeControls
        contentFit="contain"
      />
    </View>
  );
}

function MediaItem({ media }: { media: ExerciseMediaDto }) {
  const [imgFailed, setImgFailed] = useState(false);
  if (media.type === "VIDEO") {
    return <InlineVideoCard media={media} />;
  }
  if (imgFailed) {
    return (
      <View style={s.mediaPlaceholder}>
        <Feather name="image" size={24} color={C.mutedOnDark} />
        <Text style={s.muted}>Không tải được hình minh họa.</Text>
      </View>
    );
  }
  return (
    <Image
      source={{ uri: media.url }}
      style={s.mediaImage}
      resizeMode="cover"
      onError={() => setImgFailed(true)}
    />
  );
}

function FilterRow({
  title,
  options,
  selected,
  onSelect,
}: {
  title: string;
  options: { code: string; label: string }[];
  selected: string;
  onSelect: (code: string) => void;
}) {
  if (!options.length) return null;
  return (
    <View style={s.filterGroup}>
      <Text style={s.filterTitle}>{title}</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.chipRow}>
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ selected: selected === "" }}
          style={[s.chip, selected === "" && s.chipOn]}
          onPress={() => onSelect("")}
        >
          <Text style={[s.chipText, selected === "" && s.chipTextOn]}>Tất cả</Text>
        </Pressable>
        {options.map((opt) => {
          const on = selected === opt.code;
          return (
            <Pressable
              key={opt.code}
              accessibilityRole="button"
              accessibilityState={{ selected: on }}
              style={[s.chip, on && s.chipOn]}
              onPress={() => onSelect(on ? "" : opt.code)}
            >
              <Text style={[s.chipText, on && s.chipTextOn]}>{opt.label}</Text>
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}

export function ExerciseLibraryPanel({
  baseUrl,
  session,
  onBack,
  onNotifications,
  onOpenAssistant,
  onSelectExercise,
  onCatalogUnavailable,
  onCatalogAvailable,
}: {
  baseUrl: string;
  session: MobileSession;
  onBack: () => void;
  onNotifications?: () => void;
  onOpenAssistant?: () => void;
  onSelectExercise?: (exercise: ExerciseSummaryDto) => void;
  onCatalogUnavailable?: () => void;
  onCatalogAvailable?: () => void;
}) {
  const [query, setQuery] = useState("");
  const [muscleGroup, setMuscleGroup] = useState("");
  const [equipmentCode, setEquipmentCode] = useState("");
  const [movementType, setMovementType] = useState("");
  const [page, setPage] = useState(1);

  const [filters, setFilters] = useState<ExerciseFilterOptionsDto | null>(null);
  const [filterError, setFilterError] = useState<ExerciseApiError | null>(null);

  const [catalog, setCatalog] = useState<ExercisePageDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [listError, setListError] = useState<ExerciseApiError | null>(null);
  const [retryToken, setRetryToken] = useState(0);

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [detail, setDetail] = useState<ExerciseDetailDto | null>(null);
  const [history, setHistory] = useState<ExerciseHistorySessionDto[]>([]);
  const [historyError, setHistoryError] = useState<string | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState<{ notFound: boolean; message: string } | null>(null);
  const [detailRetry, setDetailRetry] = useState(0);
  const [failedThumbIds, setFailedThumbIds] = useState<Record<string, boolean>>({});

  const listAbort = useRef<AbortController | null>(null);
  const listSeq = useRef(0);

  const loadFilters = useCallback(async (signal?: AbortSignal) => {
    setFilterError(null);
    try {
      const data = await getExerciseFilters(baseUrl, session, signal);
      if (!signal?.aborted) {
        setFilters(data);
      }
    } catch (e) {
      if (signal?.aborted || (e instanceof MobileApiError && e.body.code === "ABORTED")) return;
      setFilterError(formatApiError(e));
    }
  }, [baseUrl, session]);

  useEffect(() => {
    const controller = new AbortController();
    void loadFilters(controller.signal);
    return () => controller.abort();
  }, [loadFilters, retryToken]);

  useEffect(() => {
    listAbort.current?.abort();
    const controller = new AbortController();
    listAbort.current = controller;
    const seq = ++listSeq.current;

    if (page === 1) setLoading(true);
    else setLoadingMore(true);
    setListError(null);

    getExercises(
      baseUrl,
      session,
      {
        q: query,
        muscle: muscleGroup || undefined,
        equipment: equipmentCode || undefined,
        movement: movementType || undefined,
        page,
        pageSize: PAGE_SIZE,
      },
      controller.signal,
    )
      .then((res) => {
        if (controller.signal.aborted || listSeq.current !== seq) return;
        onCatalogAvailable?.();
        setCatalog((prev) =>
          page > 1 && prev
            ? { ...res, items: [...prev.items, ...res.items] }
            : res,
        );
      })
      .catch((e) => {
        if (
          controller.signal.aborted ||
          listSeq.current !== seq ||
          (e instanceof MobileApiError && e.body.code === "ABORTED")
        ) {
          return;
        }
        const err = formatApiError(e);
        setListError(err);
        if (err.catalogUnavailable) onCatalogUnavailable?.();
      })
      .finally(() => {
        if (controller.signal.aborted || listSeq.current !== seq) return;
        setLoading(false);
        setLoadingMore(false);
      });

    return () => controller.abort();
  }, [baseUrl, session, query, muscleGroup, equipmentCode, movementType, page, retryToken, onCatalogAvailable, onCatalogUnavailable]);

  useEffect(() => {
    if (!selectedId) {
      setDetail(null);
      setHistory([]);
      setHistoryError(null);
      setDetailError(null);
      setDetailLoading(false);
      return;
    }
    const controller = new AbortController();
    setDetail(null);
    setHistory([]);
    setHistoryError(null);
    setDetailError(null);
    setDetailLoading(true);
    const historyPromise =
      session.user.role === "MEMBER"
        ? getExerciseHistory(baseUrl, session, selectedId, controller.signal)
            .then((rows) => ({ rows, error: null as string | null }))
            .catch((e) => {
              if (controller.signal.aborted || (e instanceof MobileApiError && e.body.code === "ABORTED")) {
                return { rows: [] as ExerciseHistorySessionDto[], error: null as string | null };
              }
              return {
                rows: [] as ExerciseHistorySessionDto[],
                error: e instanceof Error ? e.message : "Không tải được lịch sử tập cá nhân.",
              };
            })
        : Promise.resolve({ rows: [] as ExerciseHistorySessionDto[], error: null as string | null });
    Promise.all([
      getExerciseDetail(baseUrl, session, selectedId, controller.signal),
      historyPromise,
    ])
      .then(([res, histResult]) => {
        if (controller.signal.aborted) return;
        setDetail(res);
        setHistory(histResult.rows);
        setHistoryError(histResult.error);
      })
      .catch((e) => {
        if (controller.signal.aborted || (e instanceof MobileApiError && e.body.code === "ABORTED")) return;
        if (e instanceof MobileApiError && (e.status === 404 || e.body.code === "EXERCISE_NOT_FOUND")) {
          setDetailError({
            notFound: true,
            message: e.body.message || "Bài tập không còn tồn tại hoặc đã lưu trữ.",
          });
          return;
        }
        setDetailError({
          notFound: false,
          message: e instanceof Error ? e.message : "Không tải được chi tiết bài tập.",
        });
      })
      .finally(() => {
        if (!controller.signal.aborted) setDetailLoading(false);
      });
    return () => controller.abort();
  }, [baseUrl, session, selectedId, detailRetry]);

  const hasActiveFilters = Boolean(
    query.trim() || muscleGroup || equipmentCode || movementType,
  );

  function updateFilter(setter: (val: string) => void, value: string) {
    setter(value);
    setPage(1);
  }

  function clearFilters() {
    setQuery("");
    setMuscleGroup("");
    setEquipmentCode("");
    setMovementType("");
    setPage(1);
  }

  function retryAll() {
    setRetryToken((n) => n + 1);
  }

  const items: ExerciseSummaryDto[] = catalog?.items ?? [];
  const total = catalog?.total ?? 0;

  return (
    <View style={s.root}>
      <View style={s.headerWrap}>
        <MobileBackHeader onBack={onBack} onNotifications={onNotifications} />
        {onOpenAssistant && <Pressable accessibilityRole="button" style={{ flexDirection: "row", alignItems: "center", gap: 7, paddingVertical: 8, alignSelf: "flex-start" }} onPress={onOpenAssistant}>
          <Feather name="message-circle" size={16} color={C.lime} />
          <Text style={{ color: C.lime, fontWeight: "800", fontSize: 12 }}>Hỏi Trợ lý tập luyện AI</Text>
        </Pressable>}
      </View>
      <ScrollView contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
        <View style={s.titleRow}>
          <Text style={s.h1}>Thư viện bài tập</Text>
          {hasActiveFilters && items.length > 0 && (
            <Pressable accessibilityRole="button" style={s.clearBtn} onPress={clearFilters}>
              <Text style={s.clearBtnText}>Xóa bộ lọc</Text>
            </Pressable>
          )}
        </View>

        <View style={s.searchBox}>
          <Feather name="search" size={18} color={C.mutedOnDark} />
          <TextInput
            style={s.searchInput}
            value={query}
            onChangeText={(text) => updateFilter(setQuery, text)}
            placeholder="Tìm bài tập theo tên hoặc mã..."
            placeholderTextColor={C.mutedOnDark}
            accessibilityLabel="Tìm kiếm bài tập"
            returnKeyType="search"
          />
          {query ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Xóa từ khóa"
              onPress={() => updateFilter(setQuery, "")}
            >
              <Feather name="x-circle" size={18} color={C.mutedOnDark} />
            </Pressable>
          ) : null}
        </View>

        {filterError && !listError?.catalogUnavailable ? (
          <View style={s.noticeBox} accessibilityRole="alert">
            <Text style={s.noticeText}>{filterError.message}</Text>
            <Pressable accessibilityRole="button" onPress={retryAll}>
              <Text style={s.retryText}>Thử lại bộ lọc</Text>
            </Pressable>
          </View>
        ) : filters ? (
          <View style={s.filtersWrap}>
            <FilterRow
              title="Nhóm cơ"
              options={filters.muscleGroups}
              selected={muscleGroup}
              onSelect={(v) => updateFilter(setMuscleGroup, v)}
            />
            <FilterRow
              title="Dụng cụ"
              options={filters.equipmentCodes}
              selected={equipmentCode}
              onSelect={(v) => updateFilter(setEquipmentCode, v)}
            />
            <FilterRow
              title="Kiểu vận động"
              options={filters.movementPatterns}
              selected={movementType}
              onSelect={(v) => updateFilter(setMovementType, v)}
            />
          </View>
        ) : null}

        {loading && page === 1 ? (
          <View style={s.centerBox} accessibilityLiveRegion="polite">
            <ActivityIndicator color={C.lime} />
            <Text style={s.muted}>Đang tải danh sách bài tập…</Text>
          </View>
        ) : listError ? (
          <View style={s.errorBox} accessibilityRole="alert">
            <Text style={s.errorTitle}>
              {listError.catalogUnavailable ? "API Thư viện bài tập chưa khả dụng" : "Không tải được danh sách bài tập"}
            </Text>
            <Text style={s.errorBody}>{listError.message}</Text>
            <Pressable accessibilityRole="button" style={s.retryBtn} onPress={retryAll}>
              <Text style={s.retryBtnText}>Thử lại</Text>
            </Pressable>
          </View>
        ) : items.length === 0 ? (
          <View style={s.emptyBox}>
            <Text style={s.emptyTitle}>
              {hasActiveFilters
                ? "Không tìm thấy bài tập phù hợp với bộ lọc."
                : "Thư viện bài tập hiện chưa có bài nào."}
            </Text>
            {hasActiveFilters && (
              <Pressable accessibilityRole="button" style={s.retryBtn} onPress={clearFilters}>
                <Text style={s.retryBtnText}>Xóa bộ lọc</Text>
              </Pressable>
            )}
          </View>
        ) : (
          <View style={s.list}>
            <Text style={s.countMeta}>
              Hiển thị {items.length} / {total} bài tập
            </Text>
            {items.map((item) => {
              const stateStyle =
                item.equipmentState === "AVAILABLE"
                  ? s.stateAvailable
                  : item.equipmentState === "UNAVAILABLE"
                    ? s.stateUnavailable
                    : s.stateUnknown;
              const stateTextStyle =
                item.equipmentState === "AVAILABLE"
                  ? s.stateTextAvailable
                  : item.equipmentState === "UNAVAILABLE"
                    ? s.stateTextUnavailable
                    : s.stateTextUnknown;
              const stateDotStyle =
                item.equipmentState === "AVAILABLE"
                  ? s.stateDotAvailable
                  : item.equipmentState === "UNAVAILABLE"
                    ? s.stateDotUnavailable
                    : s.stateDotUnknown;
              return (
              <View key={item.id} style={s.card}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={item.name}
                  style={s.cardTop}
                  onPress={() => setSelectedId(item.id)}
                >
                  {item.thumbnailUrl && !failedThumbIds[item.id] ? (
                    <Image
                      source={{ uri: item.thumbnailUrl }}
                      style={s.thumb}
                      resizeMode="cover"
                      onError={() =>
                        setFailedThumbIds((prev) =>
                          prev[item.id] ? prev : { ...prev, [item.id]: true },
                        )
                      }
                    />
                  ) : (
                    <View style={s.thumbFallback}>
                      <Feather name="activity" size={22} color={C.lime} />
                    </View>
                  )}
                  <View style={s.cardBody}>
                    <Text style={s.codeText}>{item.code}</Text>
                    <Text style={s.cardTitle}>{item.name}</Text>
                    <Text style={s.cardMeta}>
                      {labelForMuscle(item.primaryMuscle, filters)} ·{" "}
                      {labelForMovement(item.movementPattern, filters)}
                    </Text>
                    <View style={s.kvRow}>
                      <Text style={s.kvLabel}>Dụng cụ</Text>
                      <Text style={s.kvValue}>
                        {labelForEquipment(item.equipmentCode, filters)}
                      </Text>
                    </View>
                  </View>
                </Pressable>
                <View style={s.cardFooter}>
                  <View style={[s.stateBadge, stateStyle]}>
                    <View style={[s.stateDot, stateDotStyle]} />
                    <Text style={[s.stateText, stateTextStyle]}>
                      {labelForEquipmentState(item.equipmentState)}
                    </Text>
                  </View>
                  {onSelectExercise && (
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={`Chọn ${item.name}`}
                      style={s.selectCardBtn}
                      onPress={() => onSelectExercise(item)}
                    >
                      <Text style={s.selectCardBtnText}>Chọn bài</Text>
                    </Pressable>
                  )}
                </View>
              </View>
              );
            })}

            {items.length < total && (
              <Pressable
                accessibilityRole="button"
                disabled={loadingMore}
                style={[s.loadMoreBtn, loadingMore && { opacity: 0.6 }]}
                onPress={() => setPage((p) => p + 1)}
              >
                <Text style={s.loadMoreText}>{loadingMore ? "Đang tải thêm…" : "Tải thêm"}</Text>
              </Pressable>
            )}
          </View>
        )}
      </ScrollView>

      {selectedId !== null && (
        <Modal
          visible={selectedId !== null}
          animationType="slide"
          onRequestClose={() => setSelectedId(null)}
        >
        <SafeAreaProvider>
        <SafeAreaView style={s.root}>
          <View style={s.detailTopBar}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Đóng chi tiết"
              style={s.closeDetailBtn}
              onPress={() => setSelectedId(null)}
            >
              <Feather name="arrow-left" size={20} color="white" />
              <Text style={s.closeDetailText}>Đóng chi tiết</Text>
            </Pressable>
          </View>
          <ScrollView contentContainerStyle={s.content}>
            {detailLoading ? (
              <View style={s.centerBox}>
                <ActivityIndicator color={C.lime} />
                <Text style={s.muted}>Đang tải chi tiết bài tập…</Text>
              </View>
            ) : detailError ? (
              <View style={s.errorBox} accessibilityRole="alert">
                <Text style={s.errorTitle}>
                  {detailError.notFound ? "Bài tập không khả dụng" : "Không tải được chi tiết bài tập"}
                </Text>
                <Text style={s.errorBody}>{detailError.message}</Text>
                <View style={s.detailErrorActions}>
                  {!detailError.notFound && (
                    <Pressable
                      accessibilityRole="button"
                      style={s.retryBtn}
                      onPress={() => setDetailRetry((n) => n + 1)}
                    >
                      <Text style={s.retryBtnText}>Thử lại</Text>
                    </Pressable>
                  )}
                  <Pressable
                    accessibilityRole="button"
                    style={s.clearBtn}
                    onPress={() => setSelectedId(null)}
                  >
                    <Text style={s.clearBtnText}>Quay lại danh sách</Text>
                  </Pressable>
                </View>
              </View>
            ) : detail ? (() => {
              const latestSession = history[0] ?? null;
              const bestSet = latestSession
                ? [...latestSession.sets].sort(
                    (a, b) => (b.estimated1RM ?? 0) - (a.estimated1RM ?? 0),
                  )[0] ?? null
                : null;
              return (
              <View style={s.detailBody}>
                <Text style={s.codeText}>{detail.code}</Text>
                <Text style={s.h1}>{detail.name}</Text>

                <View style={s.detailMetaBox}>
                  <View style={s.kvRow}>
                    <Text style={s.kvLabel}>Nhóm cơ chính</Text>
                    <Text style={s.kvValue}>
                      {labelForMuscle(detail.primaryMuscle, filters)}
                    </Text>
                  </View>
                  <View style={s.kvRow}>
                    <Text style={s.kvLabel}>Nhóm cơ phụ</Text>
                    <Text style={s.kvValue}>
                      {detail.secondaryMuscles.length
                        ? detail.secondaryMuscles.map((g) => labelForMuscle(g, filters)).join(", ")
                        : "Không có"}
                    </Text>
                  </View>
                  <View style={s.kvRow}>
                    <Text style={s.kvLabel}>Kiểu vận động</Text>
                    <Text style={s.kvValue}>
                      {labelForMovement(detail.movementPattern, filters)}
                    </Text>
                  </View>
                  <View style={s.kvRow}>
                    <Text style={s.kvLabel}>Dụng cụ</Text>
                    <Text style={s.kvValue}>
                      {labelForEquipment(detail.equipmentCode, filters)}
                    </Text>
                  </View>
                </View>

                {detail.media.length > 0 && (
                  <View style={s.detailSection}>
                    <Text style={s.detailSectionTitle}>Hình ảnh &amp; Video minh họa</Text>
                    {detail.media.map((m, idx) => (
                      <MediaItem key={`${m.url}-${idx}`} media={m} />
                    ))}
                  </View>
                )}

                <View style={s.detailSection}>
                  <Text style={s.detailSectionTitle}>Trạng thái thiết bị</Text>
                  <Text
                    style={[
                      s.detailText,
                      {
                        fontWeight: "700",
                        color:
                          detail.equipmentStatus.equipmentState === "AVAILABLE"
                            ? "#8DC86A"
                            : detail.equipmentStatus.equipmentState === "UNAVAILABLE"
                              ? "#F2B84B"
                              : "#AAA9B2",
                      },
                    ]}
                  >
                    {labelForEquipmentState(detail.equipmentStatus.equipmentState)}
                    {detail.equipmentStatus.operationalCount !== null
                      ? ` · ${detail.equipmentStatus.operationalCount} máy sẵn sàng`
                      : ""}
                  </Text>
                  <Text style={s.muted}>{detail.equipmentStatus.note}</Text>
                  <Text style={s.muted}>
                    Cập nhật lúc {formatDateTimeVN(detail.equipmentStatus.asOf)}
                  </Text>
                  {detail.equipmentStatus.instances && detail.equipmentStatus.instances.length > 0 && (
                    <View style={{ gap: 6, marginTop: 6 }}>
                      {detail.equipmentStatus.instances.map((inst) => (
                        <Text key={inst.id} style={s.cardMeta}>
                          • {inst.name} ({inst.code}) · {inst.zone} ·{" "}
                          <Text style={{ color: equipmentStatusColor(inst.status), fontWeight: "700" }}>
                            {formatEquipmentInstanceStatus(inst.status)}
                          </Text>
                        </Text>
                      ))}
                    </View>
                  )}
                </View>

                <View style={s.detailSection}>
                  <Text style={s.detailSectionTitle}>Lịch sử cá nhân</Text>
                  {historyError ? (
                    <Text style={s.noticeText}>{historyError}</Text>
                  ) : latestSession && bestSet ? (
                    <Text style={s.detailText}>
                      Lần gần nhất (
                      {latestSession.performedAt
                        ? formatDateTimeVN(latestSession.performedAt)
                        : latestSession.performedOn}
                      ): {bestSet.weightKg} kg × {bestSet.reps} lần
                      {bestSet.estimated1RM !== null
                        ? ` · Tối đa 1 lần ≈ ${bestSet.estimated1RM} kg`
                        : ""}
                      {bestSet.isPR ? " 🏆 PR" : ""}
                    </Text>
                  ) : (
                    <Text style={s.muted}>Chưa có lịch sử tập bài này</Text>
                  )}
                </View>

                {detail.instructions.length > 0 && (
                  <View style={s.detailSection}>
                    <Text style={s.detailSectionTitle}>Các bước thực hiện</Text>
                    {detail.instructions.map((step, i) => (
                      <Text key={i} style={s.detailText}>
                        {i + 1}. {step}
                      </Text>
                    ))}
                  </View>
                )}

                {detail.safetyNotes.length > 0 && (
                  <View style={s.detailSection}>
                    <Text style={s.detailSectionTitle}>Lưu ý an toàn</Text>
                    {detail.safetyNotes.map((note, i) => (
                      <Text key={i} style={s.detailText}>
                        • {note}
                      </Text>
                    ))}
                  </View>
                )}

                {detail.commonMistakes.length > 0 && (
                  <View style={s.detailSection}>
                    <Text style={s.detailSectionTitle}>Lỗi thường gặp</Text>
                    {detail.commonMistakes.map((mistake, i) => (
                      <Text key={i} style={s.detailText}>
                        • {mistake}
                      </Text>
                    ))}
                  </View>
                )}
                {onSelectExercise && (
                  <Pressable
                    accessibilityRole="button"
                    style={s.selectDetailBtn}
                    onPress={() => {
                      onSelectExercise(detail);
                      setSelectedId(null);
                    }}
                  >
                    <Text style={s.selectDetailBtnText}>Thêm vào buổi tập</Text>
                  </Pressable>
                )}
              </View>
              );
            })() : null}
          </ScrollView>
        </SafeAreaView>
        </SafeAreaProvider>
        </Modal>
      )}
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
  content: {
    padding: 16,
    paddingBottom: 40,
    width: "100%",
    maxWidth: 720,
    alignSelf: "center",
    gap: 12,
  },
  titleRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 12,
    marginTop: 6,
  },
  h1: { color: "white", fontSize: 24, fontWeight: "800", flexShrink: 1 },
  clearBtn: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: C.strokeDark,
    backgroundColor: "#24242C",
  },
  clearBtnText: { color: C.lime, fontWeight: "700", fontSize: 12 },
  searchBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: "#1E1E24",
    borderWidth: 1,
    borderColor: C.strokeDark,
    borderRadius: 16,
    paddingHorizontal: 14,
    minHeight: 48,
  },
  searchInput: { flex: 1, color: "white", fontSize: 15, paddingVertical: 10 },
  filtersWrap: { gap: 10 },
  filterGroup: { gap: 6 },
  filterTitle: { color: C.mutedOnDark, fontSize: 12, fontWeight: "700", textTransform: "uppercase" },
  chipRow: { gap: 8, paddingVertical: 2 },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: "#24242C",
    borderWidth: 1,
    borderColor: C.strokeDark,
  },
  chipOn: { backgroundColor: C.lime, borderColor: C.lime },
  chipText: { color: "#D5D4DF", fontWeight: "700", fontSize: 13 },
  chipTextOn: { color: C.ink },
  noticeBox: {
    backgroundColor: "#262018",
    borderColor: "#6B5220",
    borderWidth: 1,
    borderRadius: 14,
    padding: 12,
    gap: 6,
  },
  noticeText: { color: C.amber, fontSize: 13 },
  retryText: { color: C.lime, fontWeight: "700", fontSize: 13 },
  centerBox: { paddingVertical: 32, alignItems: "center", gap: 10 },
  muted: { color: C.mutedOnDark, fontSize: 14 },
  errorBox: {
    backgroundColor: "#25191C",
    borderWidth: 1,
    borderColor: "#6E2E37",
    borderRadius: 18,
    padding: 16,
    gap: 8,
  },
  errorTitle: { color: "#FFB3BD", fontWeight: "800", fontSize: 16 },
  errorBody: { color: "#E5C6CA", fontSize: 14 },
  retryBtn: {
    alignSelf: "flex-start",
    backgroundColor: C.lime,
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 10,
    marginTop: 4,
  },
  retryBtnText: { color: C.ink, fontWeight: "800", fontSize: 14 },
  emptyBox: {
    backgroundColor: "#1B1B22",
    borderWidth: 1,
    borderColor: C.strokeDark,
    borderRadius: 18,
    padding: 20,
    alignItems: "center",
    gap: 10,
  },
  emptyTitle: { color: "#D5D4DF", fontSize: 15, textAlign: "center" },
  list: { gap: 10 },
  countMeta: { color: C.mutedOnDark, fontSize: 12, fontWeight: "700" },
  card: {
    backgroundColor: "#1B1B22",
    borderRadius: 18,
    padding: 14,
    borderWidth: 1,
    borderColor: C.strokeDark,
    gap: 10,
  },
  cardTop: { flexDirection: "row", gap: 12, alignItems: "center" },
  thumb: { width: 64, height: 64, borderRadius: 14, backgroundColor: "#282832" },
  thumbFallback: {
    width: 64,
    height: 64,
    borderRadius: 14,
    backgroundColor: "#282832",
    alignItems: "center",
    justifyContent: "center",
  },
  cardBody: { flex: 1, gap: 3 },
  codeText: { color: C.lime, fontSize: 11, fontWeight: "800" },
  cardTitle: { color: "white", fontSize: 16, fontWeight: "800" },
  cardMeta: { color: "#B9B8C3", fontSize: 13 },
  stateBadge: {
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  stateAvailable: { backgroundColor: "#1E2E20", borderColor: "#3B5F3D" },
  stateUnavailable: { backgroundColor: "#342919", borderColor: "#6E5225" },
  stateUnknown: { backgroundColor: "#252530", borderColor: "#3C3C46" },
  stateDot: { width: 7, height: 7, borderRadius: 999 },
  stateDotAvailable: { backgroundColor: "#78B85A" },
  stateDotUnavailable: { backgroundColor: "#F2B84B" },
  stateDotUnknown: { backgroundColor: "#AAA9B2" },
  stateText: { fontSize: 12, fontWeight: "700" },
  stateTextAvailable: { color: "#8DC86A" },
  stateTextUnavailable: { color: "#F2B84B" },
  stateTextUnknown: { color: "#D5D4DF" },
  cardFooter: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 8 },
  selectCardBtn: {
    backgroundColor: C.lime,
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 7,
  },
  selectCardBtnText: { color: C.ink, fontWeight: "800", fontSize: 12 },
  selectDetailBtn: {
    backgroundColor: C.lime,
    borderRadius: 14,
    paddingVertical: 14,
    alignItems: "center",
    marginTop: 4,
  },
  selectDetailBtnText: { color: C.ink, fontWeight: "900", fontSize: 15 },
  loadMoreBtn: {
    backgroundColor: "#262630",
    borderRadius: 14,
    borderWidth: 1,
    borderColor: C.strokeDark,
    paddingVertical: 14,
    alignItems: "center",
  },
  loadMoreText: { color: C.lime, fontWeight: "800", fontSize: 14 },
  detailTopBar: {
    width: "100%",
    maxWidth: 720,
    alignSelf: "center",
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: "#222227",
  },
  closeDetailBtn: { flexDirection: "row", alignItems: "center", gap: 8, alignSelf: "flex-start" },
  closeDetailText: { color: "white", fontWeight: "700", fontSize: 15 },
  detailErrorActions: { flexDirection: "row", gap: 10, alignItems: "center", marginTop: 4 },
  detailBody: { gap: 12 },
  detailSummary: { color: "#D5D4DF", fontSize: 15, lineHeight: 22 },
  detailMetaBox: {
    backgroundColor: "#1B1B22",
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: C.strokeDark,
    gap: 4,
  },
  detailSection: {
    backgroundColor: "#1B1B22",
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: C.strokeDark,
    gap: 6,
  },
  detailSectionTitle: { color: C.lime, fontSize: 14, fontWeight: "800" },
  detailText: { color: "#E9E8F0", fontSize: 14, lineHeight: 20 },
  mediaImage: { width: "100%", height: 210, borderRadius: 14, backgroundColor: "#262630" },
  videoWrap: { width: "100%", height: 220, borderRadius: 14, overflow: "hidden", backgroundColor: "#000" },
  video: { width: "100%", height: "100%" },
  mediaPlaceholder: {
    width: "100%",
    height: 120,
    borderRadius: 14,
    backgroundColor: "#24242C",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
  },
  kvRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: 12,
  },
  kvLabel: { color: "#A9A8B8", fontSize: 13, lineHeight: 19 },
  kvValue: {
    flexShrink: 1,
    textAlign: "right",
    color: "#E9E8F0",
    fontSize: 13,
    fontWeight: "600",
    lineHeight: 19,
  },
});
