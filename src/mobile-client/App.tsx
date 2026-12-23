import { BottomNavigation } from "./src/BottomNavigation";
import React, { useEffect, useRef, useState } from "react";
import Feather from "@expo/vector-icons/Feather";
import {
  ActivityIndicator,
  AppState,
  Image,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
} from "react-native";
import { SafeAreaView, SafeAreaProvider } from "react-native-safe-area-context";
import {
  DEFAULT_API_BASE_URL,
  MobileApiError,
  changeMyPassword,
  getMyProfile,
  getMyWorkouts,
  getMyCheckInSummary,
  getMyMembershipDetail,
  logoutMobile,
  restoreMobileSession,
  refreshMyMembership,
  setSessionExpiredHandler,
  updateMyProfile,
} from "./src/api";
import {
  STRONG_PASSWORD_REGEX,
  type MyCheckInSummaryDto,
  type MyMembershipDetailDto,
  type MyProfileDto,
} from "@fithub/contracts";
import { clearSession, loadSession, saveSession } from "./src/session";
import { MemberTaskPanel } from "./src/MemberTaskPanel";
import { HomePanel } from "./src/HomePanel";
import { PtBookingPanel } from "./src/PtBookingPanel";
import { PackagePurchasePanel } from "./src/PackagePurchasePanel";
import { MobileBackHeader } from "./src/MobileBackHeader";
import Svg, { Circle } from "react-native-svg";
import { CheckInPanel } from "./src/CheckInPanel";
import { AuthPanel } from "./src/AuthPanel";
import { NotificationInboxPanel } from "./src/NotificationInboxPanel";
import {
  registerNativePushToken,
  subscribeNotificationTap,
} from "./src/pushNotifications";
import { WorkoutLogPanel } from "./src/WorkoutLogPanel";
import { FreezePanel } from "./src/FreezePanel";
import { planDayToWorkout, type PlanStart } from "./src/workoutFromPlan";
import { ExerciseLibraryPanel } from "./src/ExerciseLibraryPanel";
import { ProgressRecoveryPanel } from "./src/ProgressRecoveryPanel";
import { AssistantPanel } from "./src/AssistantPanel";
import { SPORTS_IMAGES } from "./src/sportsImages";
import { C } from "./src/theme";
import type { MobileSession, MyMembershipSummary, ScreenId } from "./src/types";

// --- CÁC THÀNH PHẦN ĐỒ HỌA DÙNG CHUNG KHỚP 100% VỚI 9 MÀN HÌNH TRONG HI.ZIP ---

function FourDotsHeader({
  title,
  onPressDots,
  dotsLabel = "Tùy chọn gói tập",
}: {
  title: string;
  onPressDots?: () => void;
  dotsLabel?: string;
}) {
  return (
    <View style={styles.fourDotsHeader}>
      <Text style={styles.fourDotsTitle}>{title}</Text>
      {onPressDots ? (
        <Pressable
          style={styles.fourDotsBtn}
          accessibilityRole="button"
          accessibilityLabel={dotsLabel}
          onPress={onPressDots}
          hitSlop={10}
        >
          <View style={styles.fourDotsGrid}>
            <View style={styles.dot5} />
            <View style={styles.dot5} />
            <View style={styles.dot5} />
            <View style={styles.dot5} />
          </View>
        </Pressable>
      ) : null}
    </View>
  );
}

function TopoAndAthleteDecoration({
  imageUri,
  side,
}: {
  imageUri?: string | null;
  side: "left" | "right";
}) {
  const sizes = [110, 148, 186];
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      {sizes.map((sz, i) => {
        const posStyle =
          side === "left"
            ? { left: -30 - i * 14, bottom: -35 - i * 10 }
            : { right: -35 - i * 12, bottom: -35 - i * 10 };
        return (
          <View
            key={i}
            style={[
              styles.topoRing,
              { width: sz, height: sz, borderRadius: sz / 2 },
              posStyle,
            ]}
          />
        );
      })}
      {imageUri ? (
        <Image
          source={{ uri: imageUri }}
          style={[
            styles.athletePortrait,
            side === "left" ? { left: 12 } : { right: 10 },
          ]}
          resizeMode="cover"
        />
      ) : null}
    </View>
  );
}

function WhiteCircleBadge({
  bigText,
  smallText,
}: {
  bigText: string;
  smallText: string;
}) {
  return (
    <View style={styles.whiteCircleBadge}>
      <Text style={styles.whiteBadgeBig}>{bigText}</Text>
      <Text style={styles.whiteBadgeSmall}>{smallText}</Text>
    </View>
  );
}

function BlackMetricPill({
  mainVal,
  subVal,
  accentHex,
}: {
  mainVal: string;
  subVal: string;
  accentHex?: string;
}) {
  return (
    <View style={styles.blackMetricPill}>
      <Text style={styles.blackPillMain}>{mainVal}</Text>
      <Text style={[styles.blackPillSub, { color: accentHex || C.lime }]}>
        {subVal}
      </Text>
    </View>
  );
}

function FilterTrack({
  labels,
  activeIdx,
  onSelect,
}: {
  labels: [string, string, string];
  activeIdx: number;
  onSelect: (index: number) => void;
}) {
  return (
    <View style={styles.filterTrack}>
      {labels.map((label, i) => {
        const isAct = i === activeIdx;
        return (
          <Pressable
            key={label}
            style={[styles.filterPill, isAct && styles.filterPillActive]}
            onPress={() => onSelect(i)}
          >
            <Text
              style={[
                styles.filterPillText,
                isAct && styles.filterPillTextActive,
              ]}
            >
              {label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

function WeekCalendarStrip() {
  const dows = ["T2", "T3", "T4", "T5", "T6", "T7", "CN"];
  const today = new Date(Date.now() + 7 * 3600000);
  const weekday = (today.getUTCDay() + 6) % 7;
  const monday = Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate() - weekday);
  const doms = dows.map((_, i) => String(new Date(monday + i * 86400000).getUTCDate()).padStart(2, "0"));
  return (
    <View style={styles.weekStrip}>
      {dows.map((dow, i) => {
        const isToday = i === weekday;
        return (
          <View key={dow} style={styles.weekDayCol} accessible accessibilityLabel={`${dow} ${new Date(monday + i * 86400000).toISOString().slice(0, 10)}${isToday ? ", hôm nay" : ""}`}>
            <Text style={[styles.weekDowText, isToday && { color: C.white }]}>
              {dow}
            </Text>
            <View
              style={[
                styles.weekDomCircle,
                isToday && { backgroundColor: C.lime },
              ]}
            >
              <Text style={[styles.weekDomText, isToday && { color: C.ink }]}>
                {doms[i]}
              </Text>
            </View>
          </View>
        );
      })}
    </View>
  );
}

function FullBleedWorkoutLayout({
  imageUri,
  topTitle,
  topSub,
  rightBadgeText,
  meterBig,
  meterSub,
  onPressRightBadge,
  children,
}: {
  imageUri: string;
  topTitle: string;
  topSub: string;
  rightBadgeText?: string;
  meterBig?: string;
  meterSub?: string;
  onPressRightBadge?: () => void;
  children: React.ReactNode;
}) {
  const [keyboardOpen, setKeyboardOpen] = useState(false);
  const { height } = useWindowDimensions();
  useEffect(() => {
    const show = Keyboard.addListener(
      Platform.OS === "ios" ? "keyboardWillShow" : "keyboardDidShow",
      () => setKeyboardOpen(true),
    );
    const hide = Keyboard.addListener(
      Platform.OS === "ios" ? "keyboardWillHide" : "keyboardDidHide",
      () => setKeyboardOpen(false),
    );
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);
  return (
    <KeyboardAvoidingView
      style={styles.fullBleedRoot}
      enabled={Platform.OS === "ios"}
      behavior="padding"
    >
      <View
        style={[
          styles.photoBackdropWrap,
          { height: keyboardOpen ? 100 : Math.min(430, height * 0.46) },
        ]}
      >
        <Image
          source={{ uri: imageUri }}
          style={styles.photoBackdropImage}
          resizeMode="cover"
        />
        <View style={styles.photoDarkOverlay} />

        <View style={[styles.bleedTopRow, keyboardOpen && { marginTop: 12 }]}>
          <View style={{ flex: 1, paddingRight: 12 }}>
            <Text style={styles.bleedTopTitle}>{topTitle}</Text>
            <Text style={styles.bleedTopSub}>{topSub}</Text>
          </View>
          {rightBadgeText && (
            <Pressable style={styles.topCircleBtn} onPress={onPressRightBadge}>
              <Text style={styles.topCircleBtnText}>{rightBadgeText}</Text>
            </Pressable>
          )}
        </View>

        {meterBig && meterSub && (
          <View style={styles.bleedRightMeterCol}>
            <Text style={styles.bleedMeterBig}>{meterBig}</Text>
            <Text style={styles.bleedMeterSub}>{meterSub}</Text>
            <View style={styles.vMeterPill}>
              {[0, 1, 2, 3, 4].map((m) => {
                const barHex =
                  m === 0 ? "#E4E0FA" : m === 4 ? C.limeDeep : C.lavenderDeep;
                return (
                  <View
                    key={m}
                    style={[styles.vMeterBar, { backgroundColor: barHex }]}
                  />
                );
              })}
            </View>
          </View>
        )}
      </View>

      <View style={styles.whiteBottomSheet}>
        <View style={styles.sheetDragHandle} />
        {children}
      </View>
    </KeyboardAvoidingView>
  );
}

const PROFILE_STATUS_BADGES: Record<
  string,
  { label: string; bg: string; fg: string }
> = {
  ACTIVE: { label: "ĐANG HIỆU LỰC", bg: C.lime, fg: C.ink },
  EXPIRED: { label: "HẾT HẠN", bg: C.coral, fg: C.white },
  FROZEN: { label: "ĐANG BẢO LƯU", bg: "#5B6AD0", fg: C.white },
  SCHEDULED: { label: "CHỜ KÍCH HOẠT", bg: "#6C5CE7", fg: C.white },
  PENDING_PAYMENT: { label: "CHỜ THANH TOÁN", bg: "#D97706", fg: C.white },
  CANCELLED: { label: "ĐÃ HỦY", bg: "#4B4B57", fg: C.white },
  NONE: { label: "CHƯA ĐĂNG KÝ", bg: "#32323E", fg: C.white },
};

const GENDER_LABELS: Record<"MALE" | "FEMALE" | "OTHER", string> = {
  MALE: "Nam",
  FEMALE: "Nữ",
  OTHER: "Khác",
};

// --- ỨNG DỤNG CHÍNH ---

export default function App() {
  const [progressRequest, setProgressRequest] = useState(0);
  const [progressReturnScreen, setProgressReturnScreen] = useState<"01_HOME" | "10_WORKOUT_LOG">("01_HOME");
  const [assistantReturnScreen, setAssistantReturnScreen] = useState<"01_HOME" | "10_WORKOUT_LOG" | "13_EXERCISE_LIBRARY">("01_HOME");
  const [screen, setScreen] = useState<ScreenId>("00_LOGIN");
  const [apiBaseUrl, setApiBaseUrl] = useState<string>(DEFAULT_API_BASE_URL);

  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [session, setSession] = useState<MobileSession | null>(null);
  const [planStart, setPlanStart] = useState<PlanStart | null>(null);
  const [workoutOpened, setWorkoutOpened] = useState(false);
  useEffect(() => {
    setPlanStart(null);
    setWorkoutOpened(false);
  }, [session?.accessToken, apiBaseUrl]);
  useEffect(() => {
    if (screen === "10_WORKOUT_LOG") setWorkoutOpened(true);
  }, [screen]);
  const [initializing, setInitializing] = useState(true);
  const [restoreError, setRestoreError] = useState("");
  // UC13: số buổi tập thật trong tháng cho màn 02_MY_PACKAGE.
  const [workoutsThisMonth, setWorkoutsThisMonth] = useState<number | null>(
    null,
  );
  // SCRUM-122: lỗi tải dữ liệu màn gói tập được hiện kèm nút "Thử lại" (không nuốt lỗi).
  const [workoutsError, setWorkoutsError] = useState("");
  const [workoutsReload, setWorkoutsReload] = useState(0);
  useEffect(() => {
    if (screen !== "02_MY_PACKAGE" || !session) return;
    let live = true;
    setWorkoutsError("");
    getMyWorkouts(apiBaseUrl, session, { pageSize: 1 })
      .then((r) => live && setWorkoutsThisMonth(r.stats.sessionsThisMonth))
      .catch((e) => {
        if (!live) return;
        setWorkoutsThisMonth(null);
        setWorkoutsError(
          e instanceof Error && e.message
            ? `Số buổi tập: ${e.message}`
            : "Không tải được số buổi tập trong tháng.",
        );
      });
    return () => {
      live = false;
    };
  }, [screen, session?.accessToken, apiBaseUrl, workoutsReload]);

  const [pendingNotificationScreen, setPendingNotificationScreen] =
    useState<ScreenId | null>(null);

  useEffect(() => {
    if (!session) return;
    void registerNativePushToken(apiBaseUrl, session);
  }, [session?.accessToken, apiBaseUrl]);

  useEffect(() => {
    return subscribeNotificationTap((target) => {
      setPendingNotificationScreen(target);
    });
  }, []);

  useEffect(() => {
    if (initializing || !pendingNotificationScreen) return;
    if (session) {
      setScreen(pendingNotificationScreen);
    }
    setPendingNotificationScreen(null);
  }, [session?.accessToken, initializing, pendingNotificationScreen]);

  const [pkgDetail, setPkgDetail] = useState<MyMembershipDetailDto | null>(
    null,
  );
  const [checkInSummary, setCheckInSummary] =
    useState<MyCheckInSummaryDto | null>(null);
  const [pkgNotice, setPkgNotice] = useState<string | null>(null);
  const [myProfile, setMyProfile] = useState<MyProfileDto | null>(null);
  const [profileLoading, setProfileLoading] = useState(false);
  const [profileEditing, setProfileEditing] = useState(false);
  const [profileNameDraft, setProfileNameDraft] = useState("");
  const [profileDobDraft, setProfileDobDraft] = useState("");
  const [profileGenderDraft, setProfileGenderDraft] = useState<
    "MALE" | "FEMALE" | "OTHER" | null
  >(null);
  const [profileAddressDraft, setProfileAddressDraft] = useState("");
  const [profileBusy, setProfileBusy] = useState(false);
  const [profileError, setProfileError] = useState("");
  const [profileNotice, setProfileNotice] = useState("");
  const [profileMembership, setProfileMembership] = useState<MyMembershipSummary | null>(null);
  const [profileMembershipError, setProfileMembershipError] = useState("");
  const [profileReload, setProfileReload] = useState(0);
  const profileEditingRef = useRef(profileEditing);
  profileEditingRef.current = profileEditing;
  const [passwordEditing, setPasswordEditing] = useState(false);
  const [currentPasswordDraft, setCurrentPasswordDraft] = useState("");
  const [newPasswordDraft, setNewPasswordDraft] = useState("");
  const [confirmPasswordDraft, setConfirmPasswordDraft] = useState("");
  const [passwordBusy, setPasswordBusy] = useState(false);
  const [passwordError, setPasswordError] = useState("");
  const [passwordNotice, setPasswordNotice] = useState("");
  const [passwordVisible, setPasswordVisible] = useState<{
    current?: boolean;
    next?: boolean;
    confirm?: boolean;
  }>({});

  function resetPasswordForm() {
    setPasswordEditing(false);
    setCurrentPasswordDraft("");
    setNewPasswordDraft("");
    setConfirmPasswordDraft("");
    setPasswordError("");
    setPasswordVisible({});
  }

  useEffect(() => {
    if (screen !== "09_PROFILE") {
      setProfileMembership(null);
      setProfileMembershipError("");
      resetPasswordForm();
      setPasswordNotice("");
    }
  }, [screen]);

  useEffect(() => {
    setMyProfile(null);
    setProfileMembership(null);
    setProfileEditing(false);
    setProfileNotice("");
    resetPasswordForm();
    setPasswordNotice("");
  }, [session?.accessToken, apiBaseUrl]);

  useEffect(() => {
    if (screen !== "09_PROFILE" || !session) return;
    let live = true;
    let generation = 0;
    const refresh = async () => {
      const id = ++generation;
      const current = () => live && generation === id;
      setProfileLoading(true);
      setProfileError("");
      setProfileMembershipError("");
      await Promise.allSettled([
        getMyProfile(apiBaseUrl, session).then((profile) => {
          if (!current() || profileEditingRef.current) return;
          setMyProfile(profile);
          setProfileNameDraft(profile.displayName);
          setProfileDobDraft(profile.dateOfBirth || "");
          setProfileGenderDraft(profile.gender);
          setProfileAddressDraft(profile.address || "");
          setSession(old => old?.accessToken === session.accessToken ? {
            ...old, user: { ...old.user, displayName: profile.displayName, phone: profile.phone, email: profile.email },
          } : old);
        }).catch(e => {
          if (current()) setProfileError(e instanceof Error ? e.message : "Không tải được hồ sơ cá nhân.");
        }),
        refreshMyMembership(apiBaseUrl, session).then(membership => {
          if (!current()) return;
          setProfileMembership(membership);
          setSession(old => old?.accessToken === session.accessToken ? { ...old, membership } : old);
        }).catch(e => {
          if (current()) setProfileMembershipError(e instanceof Error ? e.message : "Không tải được gói tập.");
        }),
      ]);
      if (current()) setProfileLoading(false);
    };
    void refresh();
    const listener = AppState.addEventListener("change", state => {
      if (state === "active") void refresh();
    });
    return () => {
      live = false;
      listener.remove();
    };
  }, [screen, session?.accessToken, apiBaseUrl, profileReload]);

  async function saveMyProfile() {
    if (!session || !myProfile || profileBusy) return;
    const cleanName = profileNameDraft.trim();
    const cleanDob = profileDobDraft.trim();
    if (!cleanName) {
      setProfileError("Vui lòng nhập họ tên.");
      return;
    }
    if (
      cleanDob &&
      (!/^\d{4}-\d{2}-\d{2}$/.test(cleanDob) ||
        !Number.isFinite(Date.parse(cleanDob)) ||
        new Date(cleanDob).toISOString().slice(0, 10) !== cleanDob)
    ) {
      setProfileError("Ngày sinh phải theo định dạng YYYY-MM-DD hợp lệ.");
      return;
    }
    setProfileBusy(true);
    setProfileError("");
    setProfileNotice("");
    try {
      const updated = await updateMyProfile(apiBaseUrl, session, {
        displayName: cleanName,
        dateOfBirth: cleanDob || null,
        gender: profileGenderDraft,
        address: profileAddressDraft.trim() || null,
        version: myProfile.version,
      });
      setMyProfile(updated);
      setProfileNameDraft(updated.displayName);
      setProfileDobDraft(updated.dateOfBirth || "");
      setProfileGenderDraft(updated.gender);
      setProfileAddressDraft(updated.address || "");
      setProfileEditing(false);
      setProfileNotice("Đã cập nhật thông tin cá nhân.");
      const updatedSession: MobileSession = {
        ...session,
        user: { ...session.user, displayName: updated.displayName },
      };
      setSession(updatedSession);
      await saveSession(apiBaseUrl, updatedSession);
    } catch (e) {
      setProfileError(
        e instanceof Error ? e.message : "Không thể cập nhật hồ sơ cá nhân.",
      );
      if (e instanceof MobileApiError && e.body.code === "VERSION_CONFLICT") {
        setProfileEditing(false);
        setProfileReload(n => n + 1);
        setProfileNotice("Hồ sơ đã thay đổi. Đã tải lại bản mới, vui lòng kiểm tra trước khi sửa tiếp.");
      }
    } finally {
      setProfileBusy(false);
    }
  }
  async function submitChangePassword() {
    if (!session || passwordBusy) return;
    if (!currentPasswordDraft || !newPasswordDraft || !confirmPasswordDraft) {
      setPasswordError("Vui lòng nhập đầy đủ các trường mật khẩu.");
      return;
    }
    if (!STRONG_PASSWORD_REGEX.test(newPasswordDraft)) {
      setPasswordError(
        "Mật khẩu mới cần ít nhất 8 ký tự, gồm chữ hoa, chữ thường, số và ký tự đặc biệt.",
      );
      return;
    }
    if (newPasswordDraft === currentPasswordDraft) {
      setPasswordError("Mật khẩu mới phải khác mật khẩu hiện tại.");
      return;
    }
    if (newPasswordDraft !== confirmPasswordDraft) {
      setPasswordError("Mật khẩu xác nhận không khớp.");
      return;
    }
    setPasswordBusy(true);
    setPasswordError("");
    setPasswordNotice("");
    try {
      const res = await changeMyPassword(apiBaseUrl, session, {
        currentPassword: currentPasswordDraft,
        newPassword: newPasswordDraft,
        confirmPassword: confirmPasswordDraft,
      });
      resetPasswordForm();
      setPasswordNotice(res.message || "Đổi mật khẩu thành công.");
    } catch (e) {
      setPasswordError(
        e instanceof Error ? e.message : "Không thể đổi mật khẩu.",
      );
    } finally {
      setPasswordBusy(false);
    }
  }
  const [pkgLoadError, setPkgLoadError] = useState("");

  async function loadMyPackageData(activeSession: MobileSession) {
    setPkgLoadError("");
    try {
      const [detail, summary] = await Promise.all([
        getMyMembershipDetail(apiBaseUrl, activeSession),
        getMyCheckInSummary(apiBaseUrl, activeSession).catch(() => null),
      ]);
      setPkgDetail(detail);
      if (summary) setCheckInSummary(summary);
    } catch (e) {
      // Vẫn hiển thị theo session.membership, nhưng báo cho hội viên biết chi tiết chưa tải được.
      setPkgLoadError(
        e instanceof Error && e.message
          ? `Chi tiết gói tập: ${e.message}`
          : "Không tải được chi tiết gói tập.",
      );
    }
  }
  function retryPackageData() {
    if (!session) return;
    void loadMyPackageData(session);
    setWorkoutsReload((n) => n + 1);
  }

  useEffect(() => {
    if (session && (screen === "02_MY_PACKAGE" || screen === "05_EXPIRED")) {
      void loadMyPackageData(session);
    }
  }, [screen, session?.accessToken, apiBaseUrl]);
  async function restore() {
    setInitializing(true);
    setRestoreError("");
    try {
      const stored = await loadSession();
      if (stored) {
        // The current app configuration is authoritative. A restored session
        // must not pin this device to the machine's previous Wi-Fi address.
        setApiBaseUrl(DEFAULT_API_BASE_URL);
        const current = await restoreMobileSession(
          DEFAULT_API_BASE_URL,
          stored.accessToken,
        );
        await saveSession(DEFAULT_API_BASE_URL, {
          ...current,
          expiresAt: stored.expiresAt,
        });
        setSession({ ...current, expiresAt: stored.expiresAt });
        setScreen("01_HOME");
      }
    } catch (e) {
      if (e instanceof MobileApiError && e.status === 401) {
        await clearSession();
        setSession(null);
        setScreen("00_LOGIN");
      } else
        setRestoreError(
          e instanceof Error ? e.message : "Không thể khôi phục phiên.",
        );
    } finally {
      setInitializing(false);
    }
  }
  useEffect(() => {
    void restore();
    setSessionExpiredHandler(() => {
      void clearSession();
      setSession(null);
      setScreen("00_LOGIN");
      setErrorMsg(
        "Phiên đã hết hạn hoặc đăng nhập trên thiết bị khác. Vui lòng đăng nhập lại.",
      );
    });
    return () => setSessionExpiredHandler(() => {});
  }, []);
  useEffect(() => {
    if (!session) return;
    let live = true;
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active")
        void restoreMobileSession(apiBaseUrl, session.accessToken)
          .then((current) => {
            if (live) setSession({ ...current, expiresAt: session.expiresAt });
          })
          .catch((e) => {
            if (live)
              setErrorMsg(
                e instanceof Error ? e.message : "Không thể kiểm tra phiên.",
              );
          });
    });
    return () => {
      live = false;
      subscription.remove();
    };
  }, [session?.accessToken, apiBaseUrl]);
  async function authenticated(next: MobileSession) {
    await saveSession(apiBaseUrl, next);
    setSession(next);
    setErrorMsg(null);
    setScreen("01_HOME");
  }
  async function logout() {
    if (!session || loading) return;
    setLoading(true);
    setErrorMsg(null);
    try {
      await logoutMobile(apiBaseUrl, session.accessToken);
      await clearSession();
      setSession(null);
      setScreen("00_LOGIN");
    } catch (e) {
      setErrorMsg(e instanceof Error ? e.message : "Chưa thể đăng xuất.");
    } finally {
      setLoading(false);
    }
  }

  function handleBottomDockSelect(tabIdx: number) {
    if (tabIdx === 0) {
      setScreen("01_HOME");
    } else if (tabIdx === 1) {
      setProgressRequest((v) => v + 1);
      setScreen("01_HOME");
    } else if (tabIdx === 2) {
      setScreen("03_QR_CODE");
    } else if (tabIdx === 3) {
      setScreen("09_PROFILE");
    }
  }

  const firstNameUpper = session?.user.displayName
    ? session.user.displayName.split(" ").slice(-2).join(" ").toUpperCase()
    : "MINH ANH";

  const shortDisplayName = session?.user.displayName || "Nguyễn Minh Anh";

  if (initializing || restoreError)
    return (
      <SafeAreaProvider>
        <SafeAreaView
          style={[styles.safeArea, { justifyContent: "center", padding: 24 }]}
        >
          {initializing ? (
            <ActivityIndicator color={C.lime} />
          ) : (
            <>
              <Text style={{ color: C.white, marginBottom: 16 }}>
                {restoreError}
              </Text>
              <Pressable
                style={styles.limePillButton}
                onPress={() => void restore()}
              >
                <Text style={styles.limePillButtonText}>Thử lại</Text>
              </Pressable>
              <Pressable
                style={styles.limePillButton}
                onPress={() => {
                  void clearSession();
                  setRestoreError("");
                  setSession(null);
                  setScreen("00_LOGIN");
                }}
              >
                <Text style={styles.limePillButtonText}>Về đăng nhập</Text>
              </Pressable>
            </>
          )}
        </SafeAreaView>
      </SafeAreaProvider>
    );
  return (
    <SafeAreaProvider>
      <SafeAreaView style={styles.safeArea}>
        <StatusBar barStyle="light-content" />
        {errorMsg ? (
          <View style={{ backgroundColor: C.white, padding: 12 }}>
            <Text accessibilityRole="alert" style={{ color: "#b42318" }}>
              {errorMsg}
            </Text>
          </View>
        ) : null}

        {/* =====================================================================
          00 · ĐĂNG NHẬP
         ===================================================================== */}
        {screen === "00_LOGIN" && (
          <FullBleedWorkoutLayout
            imageUri={SPORTS_IMAGES.loginFull}
            topTitle="FitHub"
            topSub="Tập luyện mỗi ngày"
          >
            <AuthPanel baseUrl={apiBaseUrl} onAuthenticated={authenticated} />
          </FullBleedWorkoutLayout>
        )}

        {/* =====================================================================
          01 · TRANG CHỦ HỘI VIÊN
         ===================================================================== */}
        {screen === "01_HOME" && (
          <HomePanel
            session={session!}
            baseUrl={apiBaseUrl}
            progressRequest={progressRequest}
            onMembershipChanged={membership => setSession(old =>
              old && old.accessToken === session?.accessToken ? { ...old, membership } : old)}
            onNavigate={setScreen}
            onOpenProgress={() => {
              setProgressReturnScreen("01_HOME");
              setScreen("14_PROGRESS_RECOVERY");
            }}
            onOpenAssistant={() => {
              setAssistantReturnScreen("01_HOME");
              setScreen("15_AI_ASSISTANT");
            }}
          />
        )}
        {screen === "10_TRAINERS" && session && (
          <PtBookingPanel
            onNotifications={() => setScreen("11_NOTIFICATIONS")}
            baseUrl={apiBaseUrl}
            token={session.accessToken}
            onBack={() => setScreen("01_HOME")}
          />
        )}

        {/* =====================================================================
          02 · GÓI TẬP CỦA TÔI
         ===================================================================== */}
        {screen === "02_MY_PACKAGE" &&
          (() => {
            const summaryPkg = session?.membership || null;
            const detailPkg = pkgDetail?.activeMembership || null;
            const totalDays = Math.max(0, summaryPkg?.totalDays ?? 0);
            const remainingDays = Math.max(0, summaryPkg?.daysRemaining ?? 0);
            const elapsedDays = Math.max(
              0,
              summaryPkg?.daysUsed ?? totalDays - remainingDays,
            );
            const pkgName =
              detailPkg?.packageName ||
              summaryPkg?.packageName ||
              "Chưa có gói tập";
            const fmtDate = (isoOrDate?: string) => {
              if (!isoOrDate) return "—";
              if (isoOrDate.includes("/")) return isoOrDate;
              return isoOrDate.slice(0, 10).split("-").reverse().join("/");
            };
            const monthLabel = new Intl.DateTimeFormat("vi-VN", {
              month: "long",
              year: "numeric",
              timeZone: "Asia/Ho_Chi_Minh",
            }).format(new Date());
            const sessionsMonth = workoutsThisMonth ?? "–";
            const ptRem = detailPkg?.ptSessionsRemaining ?? 0;
            const ptSnap = detailPkg?.ptSessionsSnapshot ?? 0;
            const frozenUsed = detailPkg?.frozenDaysUsed ?? 0;
            const frozenLimit = 30;
            const durationMonths =
              detailPkg?.durationMonths ?? summaryPkg?.durationMonths ?? 0;
            const currentStatus = detailPkg?.status || summaryPkg?.state;
            const canFreezeNow =
              currentStatus === "ACTIVE" &&
              durationMonths >= 6 &&
              frozenLimit - frozenUsed >= 7 &&
              !!detailPkg?.id;

            return (
              <View style={styles.darkScreenRoot}>
                <View
                  style={{
                    paddingHorizontal: 22,
                    paddingTop: 4,
                    paddingBottom: 4,
                    backgroundColor: C.phoneBg,
                    borderBottomWidth: 1,
                    borderBottomColor: "#222227",
                    zIndex: 10,
                  }}
                >
                  <MobileBackHeader
                    onBack={() => setScreen("01_HOME")}
                    onNotifications={() => setScreen("11_NOTIFICATIONS")}
                  />
                </View>
                <ScrollView
                  contentContainerStyle={[
                    styles.darkScrollContent,
                    { paddingTop: 16 },
                  ]}
                  showsVerticalScrollIndicator={false}
                >
                  <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
                    <Text style={{ color: C.white, fontSize: 25, fontWeight: "800", flex: 1 }}>Gói tập của tôi</Text>
                  </View>

                  {pkgNotice ? (
                    <View
                      style={{
                        backgroundColor: C.lime,
                        padding: 12,
                        borderRadius: 16,
                        marginBottom: 14,
                      }}
                    >
                      <Text style={{ color: C.ink, fontWeight: "700" }}>
                        {pkgNotice}
                      </Text>
                    </View>
                  ) : null}

                  {pkgLoadError || workoutsError ? (
                    <View
                      accessibilityLiveRegion="polite"
                      style={{
                        backgroundColor: C.cardDark,
                        borderColor: C.coral,
                        borderWidth: 1,
                        padding: 12,
                        borderRadius: 16,
                        marginBottom: 14,
                        gap: 4,
                      }}
                    >
                      {[pkgLoadError, workoutsError]
                        .filter(Boolean)
                        .map((msg) => (
                          <Text key={msg} style={{ color: C.coral, fontWeight: "600" }}>
                            {msg}
                          </Text>
                        ))}
                      <Pressable
                        accessibilityRole="button"
                        onPress={retryPackageData}
                      >
                        <Text style={{ color: C.lime, fontWeight: "700", marginTop: 4 }}>
                          Thử lại
                        </Text>
                      </Pressable>
                    </View>
                  ) : null}

                  <View style={styles.monthRow}>
                    <Text style={styles.monthTitle}>{monthLabel}</Text>
                  </View>

                  <WeekCalendarStrip />

                  {/* Banner Lime: Lịch tập hôm nay */}
                  <Pressable
                    style={styles.limeBanner126}
                    onPress={() => {
                      setScreen("03_QR_CODE");
                    }}
                  >
                    <TopoAndAthleteDecoration side="right" />
                    <Text style={styles.limeBannerTitle}>{pkgName}</Text>
                    <Text style={styles.limeBannerSub}>
                      {summaryPkg?.allowedHoursLabel ||
                        (detailPkg?.accessWindow === "OFF_PEAK"
                          ? "Khung giờ tập: 09:00 - 16:00"
                          : "Khung giờ tập: 05:30 - 22:00")}
                    </Text>
                    <View style={styles.openQrBlackPill}>
                      <Text style={styles.openQrBlackPillText}>
                        Mở thẻ QR vào tập
                      </Text>
                    </View>
                  </Pressable>

                  <FilterTrack
                    labels={["Tổng quan", "Vào cổng", "Gia hạn"]}
                    activeIdx={0}
                    onSelect={(idx) => {
                      if (idx === 1) {
                        setScreen("03_QR_CODE");
                      } else if (idx === 2) {
                        setScreen("12_PURCHASE");
                      }
                    }}
                  />

                  {/* 2 Mini Cards */}
                  <View style={styles.twoColGrid}>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel="Mở nhật ký tập luyện"
                      onPress={() => setScreen("10_WORKOUT_LOG")}
                      style={[styles.miniCard144, { backgroundColor: C.lilac }]}
                    >
                      <TopoAndAthleteDecoration side="right" />
                      <Text style={styles.miniCardTitle}>Buổi đã tập</Text>
                      <Text style={styles.miniCardBigNum}>{sessionsMonth}</Text>
                      <Text style={styles.miniCardFoot}>
                        {ptSnap > 0
                          ? `Còn ${ptRem}/${ptSnap} buổi PT`
                          : "Theo nhật ký tập tháng này"}
                      </Text>
                    </Pressable>

                    <View
                      style={[
                        styles.miniCard144,
                        { backgroundColor: C.lavender },
                      ]}
                    >
                      <TopoAndAthleteDecoration side="right" />
                      <Text style={styles.miniCardTitle}>
                        {durationMonths >= 6 ? "Quyền bảo lưu" : "Không hỗ trợ bảo lưu"}
                      </Text>
                      <Text style={styles.miniCardBodyText}>
                        {durationMonths < 6
                          ? "Chỉ áp dụng cho gói từ 6 tháng trở lên."
                          : currentStatus === "FROZEN"
                            ? `Đang bảo lưu · Đã dùng ${frozenUsed}/${frozenLimit} ngày.`
                            : `Đã dùng ${frozenUsed}/${frozenLimit} ngày bảo lưu.`}
                      </Text>
                    </View>
                  </View>

                  {/* Donut Card */}
                  <View style={styles.donutCard190}>
                    <View style={{ flex: 1, justifyContent: "space-between" }}>
                      {[
                        {
                          dot: C.strokeDark,
                          title: `${totalDays} Ngày`,
                          sub: `Tổng hạn ${pkgName}`,
                        },
                        {
                          dot: C.lavender,
                          title: `${elapsedDays} Ngày`,
                          sub: `Bắt đầu từ ${fmtDate(detailPkg?.startsOn || summaryPkg?.startsOn)}`,
                        },
                        {
                          dot: C.lime,
                          title: `${remainingDays} Ngày`,
                          sub: `Còn lại đến ${fmtDate(summaryPkg?.endsInclusive || detailPkg?.endsBefore)}`,
                        },
                      ].map((item) => (
                        <View key={item.sub} style={styles.donutLegendRow}>
                          <View
                            style={[
                              styles.donutLegendDot,
                              { backgroundColor: item.dot },
                            ]}
                          />
                          <View>
                            <Text style={styles.donutLegendTitle}>
                              {item.title}
                            </Text>
                            <Text style={styles.donutLegendSub}>
                              {item.sub}
                            </Text>
                          </View>
                        </View>
                      ))}
                    </View>

                    {/* Biểu đồ vòng tròn Donut */}
                    <View style={styles.donutOuterRing} accessible accessibilityLabel={`Thời hạn gói: đã dùng ${elapsedDays} ngày, còn ${remainingDays} trên ${totalDays} ngày`}>
                      <Svg width={112} height={112} viewBox="0 0 112 112">
                        <Circle cx={56} cy={56} r={43} fill="none" stroke={C.strokeDark} strokeWidth={26} />
                        <Circle cx={56} cy={56} r={43} fill="none" stroke={totalDays > 0 ? C.lavender : C.strokeDark} strokeWidth={26} />
                        <Circle cx={56} cy={56} r={43} fill="none" stroke={C.lime} strokeWidth={26} strokeDasharray={`${2 * Math.PI * 43 * (totalDays > 0 ? Math.max(0, Math.min(1, remainingDays / totalDays)) : 0)} ${2 * Math.PI * 43}`} rotation={-90} origin="56, 56" />
                      </Svg>
                    </View>
                  </View>

                  {pkgDetail?.scheduledMembership && (
                    <View style={[styles.infoDarkCard136, { marginTop: 14 }]}>
                      <Text style={styles.guideCoralHeading}>
                        Gói chờ kích hoạt nối tiếp
                      </Text>
                      <Text style={styles.guideBodyText}>
                        {pkgDetail.scheduledMembership.packageName} · Bắt đầu từ{" "}
                        {fmtDate(pkgDetail.scheduledMembership.startsOn)} đến{" "}
                        {fmtDate(pkgDetail.scheduledMembership.endsBefore)}.
                      </Text>
                    </View>
                  )}

                  {detailPkg?.id && session && (
                    <FreezePanel
                      key={detailPkg.id}
                      baseUrl={apiBaseUrl}
                      session={session}
                      membershipId={detailPkg.id}
                      endsBefore={detailPkg.endsBefore}
                      frozenDaysUsed={frozenUsed}
                      canFreeze={canFreezeNow}
                      onFrozen={async (message) => {
                        setPkgNotice(null);
                        setErrorMsg(null);
                        try {
                          const updatedMembership = await refreshMyMembership(
                            apiBaseUrl,
                            session,
                          );
                          setSession((curr) =>
                            curr
                              ? { ...curr, membership: updatedMembership }
                              : curr,
                          );
                        } catch {
                          // loadMyPackageData bên dưới sẽ báo lỗi nếu máy chủ không phản hồi.
                        }
                        await loadMyPackageData(session);
                        setPkgNotice(message);
                      }}
                    />
                  )}
                </ScrollView>

                <BottomNavigation
                  activeIndex={1}
                  onSelectTab={handleBottomDockSelect}
                />
              </View>
            );
          })()}

        {(
          [
            "03_QR_CODE",
            "04_CHECKIN_OK",
            "06_COOLDOWN",
            "07_QR_EXPIRED",
            "08_VERIFYING",
          ] as ScreenId[]
        ).includes(screen) &&
          session && (
            <View style={{ flex: 1 }}>
              <CheckInPanel
                onNotifications={() => setScreen("11_NOTIFICATIONS")}
                key={session.accessToken}
                baseUrl={apiBaseUrl}
                token={session.accessToken}
                onAccepted={() => {
                  void refreshMyMembership(apiBaseUrl, session)
                    .then((membership) =>
                      setSession((current) =>
                        current ? { ...current, membership } : current,
                      ),
                    )
                    .catch((e) =>
                      setErrorMsg(
                        e instanceof Error
                          ? e.message
                          : "Không thể cập nhật số buổi tập.",
                      ),
                    );
                }}
                onHome={() => setScreen("01_HOME")}
              />
              <BottomNavigation
                activeIndex={2}
                onSelectTab={handleBottomDockSelect}
              />
            </View>
          )}

        {/* =====================================================================
          05 · GÓI TẬP HẾT HẠN
         ===================================================================== */}
        {screen === "05_EXPIRED" &&
          (() => {
            const summaryPkg = session?.membership || null;
            const detailPkg = pkgDetail?.activeMembership || null;
            const endShort = summaryPkg?.endsInclusive
              ? summaryPkg.endsInclusive.slice(0, 5)
              : detailPkg?.endsBefore
                ? detailPkg.endsBefore
                    .slice(5, 10)
                    .split("-")
                    .reverse()
                    .join("/")
                : "—";
            const currentStatus = detailPkg?.status || summaryPkg?.state;

            const isPendingPayment = currentStatus === "PENDING_PAYMENT";
            const isActive = currentStatus === "ACTIVE";
            const isFrozen = currentStatus === "FROZEN";
            const isExpired = currentStatus === "EXPIRED";
            const isScheduled = currentStatus === "SCHEDULED";
            const isCancelled = currentStatus === "CANCELLED";
            const startDate = detailPkg?.startsOn || summaryPkg?.startsOn;
            const startShort = startDate
              ? /^\d{4}-\d{2}-\d{2}/.test(startDate)
                ? startDate.slice(0, 10).split("-").reverse().join("/")
                : startDate
              : "—";
            const pkgName =
              detailPkg?.packageName || summaryPkg?.packageName || "";
            const pkgCode =
              detailPkg?.code || summaryPkg?.membershipCode || "Chưa có";
            return (
              <View style={styles.darkScreenRoot}>
                <ScrollView
                  contentContainerStyle={styles.darkScrollContent}
                  showsVerticalScrollIndicator={false}
                >
                  <FourDotsHeader
                    title="Gói tập của tôi"
                    onPressDots={() => setScreen("02_MY_PACKAGE")}
                  />

                  <View
                    style={[styles.heroCard188, { backgroundColor: C.coral }]}
                  >
                    {(isActive || isExpired) && (
                      <WhiteCircleBadge
                        bigText={String(summaryPkg?.daysRemaining ?? 0)}
                        smallText="ngày"
                      />
                    )}
                    <Text style={[styles.heroCardSubLabel, { color: C.ink }]}>
                      Trạng thái hội viên
                    </Text>
                    <Text style={styles.heroCardMainTitle}>
                      {isPendingPayment
                        ? "Gói tập chờ thanh toán"
                        : isActive
                          ? "Thông tin gia hạn gói"
                          : isFrozen
                            ? "Gói tập đang bảo lưu"
                            : isScheduled
                              ? "Gói tập chưa đến ngày bắt đầu"
                              : isCancelled
                                ? "Gói tập đã hủy"
                                : isExpired
                                  ? "Gói tập đã hết hạn"
                                  : "Chưa có gói tập"}
                    </Text>
                    <Text style={[styles.heroCardMeta, { color: C.ink }]}>
                      {pkgName
                        ? `${pkgName} · hạn ${endShort}`
                        : "Chưa có gói tập đang hoạt động"}
                    </Text>
                    <View style={styles.heroPillAnchor188}>
                      <BlackMetricPill
                        mainVal={
                          isScheduled
                            ? startShort
                            : isCancelled || !currentStatus || currentStatus === "NONE"
                              ? "—"
                              : endShort
                        }
                        subVal={
                          isPendingPayment
                            ? "CHỜ THANH TOÁN"
                            : isActive
                              ? "NGÀY KẾT THÚC"
                              : isFrozen
                                ? "ĐANG BẢO LƯU"
                                : isScheduled
                                  ? "NGÀY BẮT ĐẦU"
                                  : isCancelled
                                    ? "ĐÃ HỦY"
                                    : isExpired
                                      ? "ĐÃ KẾT THÚC"
                                      : "CHƯA CÓ GÓI"
                        }
                        accentHex={C.coral}
                      />
                    </View>
                  </View>

                  <View style={styles.twoColGrid}>
                    <View
                      style={[styles.miniCard134, { backgroundColor: C.lilac }]}
                    >
                      <Text style={styles.miniCardTitle}>Gói hiện tại</Text>
                      <Text style={styles.miniCardBigNum24}>{pkgCode}</Text>
                      <Text style={styles.miniCardFoot}>
                        {pkgName || "Liên hệ lễ tân"}
                      </Text>
                    </View>

                    <View
                      style={[
                        styles.miniCard134,
                        { backgroundColor: C.lavender },
                      ]}
                    >
                      <Text style={styles.miniCardTitle}>Buổi trong tháng</Text>
                      <Text style={styles.miniCardBigNum24}>
                        {checkInSummary?.sessionsThisMonth ??
                          summaryPkg?.sessionsThisMonth ??
                          0}{" "}
                        Buổi
                      </Text>
                      <Text style={styles.miniCardFoot}>Chu kỳ hiện tại</Text>
                    </View>
                  </View>

                  <View style={styles.infoDarkCard136}>
                    <Text style={styles.guideCoralHeading}>
                      Hướng dẫn sử dụng gói tập
                    </Text>
                    <Text style={styles.guideBodyText}>
                      {isPendingPayment
                        ? "Vui lòng liên hệ lễ tân để xác nhận thanh toán. Gói chỉ sử dụng được sau khi thanh toán và đến ngày bắt đầu."
                        : isScheduled
                          ? `Gói dự kiến bắt đầu từ ${startShort}. Quyền vào tập chỉ có hiệu lực khi đến ngày bắt đầu và đáp ứng đủ điều kiện sử dụng.`
                          : isFrozen
                            ? "Gói đang bảo lưu. Vui lòng liên hệ lễ tân nếu muốn kích hoạt lại trước hạn."
                            : isCancelled
                              ? "Gói đã hủy không còn quyền sử dụng. Vui lòng liên hệ lễ tân để đăng ký gói mới."
                              : "Vui lòng gặp nhân viên lễ tân để đăng ký hoặc gia hạn. Quyền vào tập có hiệu lực khi gói đã thanh toán, đến ngày bắt đầu và đủ điều kiện sử dụng."}
                    </Text>
                  </View>

                  <Pressable accessibilityRole="button" style={styles.limePillButton} onPress={() => setScreen("12_PURCHASE")}>
                    <Text style={styles.limePillButtonText}>Đăng ký hoặc gia hạn gói</Text>
                  </Pressable>

                  <Pressable
                    style={[
                      styles.limePillButton,
                      { backgroundColor: C.lavender },
                    ]}
                    onPress={() => setScreen("01_HOME")}
                  >
                    <Text style={styles.limePillButtonText}>Về trang chủ</Text>
                  </Pressable>
                </ScrollView>

                <BottomNavigation
                  activeIndex={1}
                  onSelectTab={handleBottomDockSelect}
                />
              </View>
            );
          })()}

        {session && (screen === "TRAINING_PLAN" || screen === "INCIDENT_REPORT") && (
          <MemberTaskPanel baseUrl={apiBaseUrl} token={session.accessToken} key={screen} plan={screen === "TRAINING_PLAN"} onBack={() => setScreen("01_HOME")} onStartDay={(day) => {
            setPlanStart(planDayToWorkout(day));
            setScreen("10_WORKOUT_LOG");
          }} />
        )}

        {screen === "12_PURCHASE" && session && (
          <PackagePurchasePanel
            baseUrl={apiBaseUrl}
            onNavigate={setScreen}
            session={session}
            onBack={() => setScreen("02_MY_PACKAGE")}
            onChanged={() => {
              void loadMyPackageData(session);
              void refreshMyMembership(apiBaseUrl, session).then(membership => {
                setSession(current => current && current.accessToken === session.accessToken ? { ...current, membership } : current);
              }).catch(() => {});
            }}
          />
        )}

        {/* =====================================================================
          13 · THƯ VIỆN BÀI TẬP (UC12)
         ===================================================================== */}
        {(screen === "13_EXERCISE_LIBRARY" || (screen === "15_AI_ASSISTANT" && assistantReturnScreen === "13_EXERCISE_LIBRARY")) && session && (
          <View style={[styles.darkScreenRoot, screen !== "13_EXERCISE_LIBRARY" && { display: "none" }]}>
            <ExerciseLibraryPanel
              baseUrl={apiBaseUrl}
              session={session}
              onBack={() => setScreen("01_HOME")}
              onNotifications={() => setScreen("11_NOTIFICATIONS")}
              onOpenAssistant={() => {
                setAssistantReturnScreen("13_EXERCISE_LIBRARY");
                setScreen("15_AI_ASSISTANT");
              }}
            />
          </View>
        )}

        {/* =====================================================================
          10 · NHẬT KÝ TẬP LUYỆN (UC13)
         ===================================================================== */}
        {(workoutOpened || screen === "10_WORKOUT_LOG") && session && (
          <View style={[styles.darkScreenRoot, screen !== "10_WORKOUT_LOG" && { display: "none" }]}>
            <WorkoutLogPanel
              key={session.accessToken + apiBaseUrl}
              startFromPlan={planStart}
              onPlanConsumed={() => setPlanStart(null)}
              onNotifications={() => setScreen("11_NOTIFICATIONS")}
              baseUrl={apiBaseUrl}
              session={session}
              onBack={() => setScreen("01_HOME")}
              onOpenProgress={() => {
                setProgressReturnScreen("10_WORKOUT_LOG");
                setScreen("14_PROGRESS_RECOVERY");
              }}
              onOpenAssistant={() => {
                setAssistantReturnScreen("10_WORKOUT_LOG");
                setScreen("15_AI_ASSISTANT");
              }}
            />
          </View>
        )}

        {screen === "14_PROGRESS_RECOVERY" && session && (
          <View style={styles.darkScreenRoot}>
            <ProgressRecoveryPanel
              baseUrl={apiBaseUrl}
              session={session}
              onBack={() => setScreen(progressReturnScreen)}
              backLabel={progressReturnScreen === "10_WORKOUT_LOG" ? "Về nhật ký tập luyện" : "Về trang chủ"}
              onNotifications={() => setScreen("11_NOTIFICATIONS")}
              onOpenProfile={() => setScreen("09_PROFILE")}
            />
          </View>
        )}

        {screen === "15_AI_ASSISTANT" && session && (
          <View style={styles.darkScreenRoot}>
            <AssistantPanel
              baseUrl={apiBaseUrl}
              session={session}
              onBack={() => setScreen(assistantReturnScreen)}
              backLabel={
                assistantReturnScreen === "10_WORKOUT_LOG"
                  ? "Về nhật ký tập luyện"
                  : assistantReturnScreen === "13_EXERCISE_LIBRARY"
                    ? "Về thư viện bài tập"
                    : "Về trang chủ"
              }
              onNotifications={() => setScreen("11_NOTIFICATIONS")}
            />
          </View>
        )}

        {/* =====================================================================
          09 · HỒ SƠ HỘI VIÊN (USER PROFILE)
         ===================================================================== */}
        {/* 11 · HỘP THƯ THÔNG BÁO (UC16) */}
        {screen === "11_NOTIFICATIONS" && session && (
          <View style={styles.darkScreenRoot}>
            <NotificationInboxPanel
              baseUrl={apiBaseUrl}
              session={session}
              onBack={() => setScreen("01_HOME")}
              onNavigate={setScreen}
            />
          </View>
        )}

        {screen === "09_PROFILE" && (
          <View style={styles.darkScreenRoot}>
            <ScrollView
              contentContainerStyle={[
                styles.darkScrollContent,
                { paddingBottom: 110 },
              ]}
              showsVerticalScrollIndicator={false}
              refreshControl={<RefreshControl refreshing={profileLoading}
                onRefresh={() => setProfileReload(n => n + 1)} tintColor={C.lime} />}
            >
              <FourDotsHeader title="Hồ sơ hội viên" />
              <View style={styles.profileActionsRow}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Tải lại hồ sơ"
                  disabled={profileLoading || profileBusy}
                  style={({ pressed }) => [
                    styles.profileRefreshButton,
                    (profileLoading || profileBusy) && { opacity: 0.6 },
                    pressed && { opacity: 0.85 },
                  ]}
                  onPress={() => {
                    setProfileEditing(false);
                    setProfileReload((n) => n + 1);
                  }}
                >
                  {profileLoading ? (
                    <ActivityIndicator size="small" color={C.lime} />
                  ) : (
                    <Feather
                      name="refresh-cw"
                      size={14}
                      color={C.lime}
                      accessible={false}
                    />
                  )}
                  <Text style={styles.profileRefreshText}>
                    {profileLoading ? "Đang cập nhật hồ sơ…" : "Tải lại hồ sơ"}
                  </Text>
                </Pressable>
              </View>
              {!!profileMembershipError && (
                <View style={styles.profileErrorBanner}>
                  <Feather
                    name="alert-circle"
                    size={15}
                    color="#FF8A8A"
                    accessible={false}
                  />
                  <Text
                    accessibilityRole="alert"
                    style={styles.profileErrorBannerText}
                  >
                    Không tải được gói tập mới nhất: {profileMembershipError}. Vui lòng tải lại hồ sơ.
                  </Text>
                </View>
              )}
              {/* Thẻ đại diện hội viên */}
              <View style={styles.profileHeroCard}>
                <View
                  style={styles.profileAvatarLargeWrap}
                  accessible
                  accessibilityLabel="Ảnh đại diện mặc định"
                >
                  <Feather
                    name="user"
                    size={44}
                    color={C.white}
                    accessible={false}
                  />
                  <View style={styles.profileOnlineBadge} />
                </View>

                <Text style={styles.profileName}>
                  {myProfile?.displayName || session?.user.displayName || "Hội viên"}
                </Text>

                <View style={styles.profileCodePill}>
                  <Text style={styles.profileCodeText}>
                    MÃ HỘI VIÊN: {myProfile?.memberCode || session?.membership.memberCode || "Chưa có mã"}
                  </Text>
                </View>

                <Text style={styles.profileSubRole}>
                  Hội viên chính thức FitHub
                </Text>
              </View>

              {/* Thông tin gói tập đang sử dụng */}
              {profileMembership ? (
              <View style={styles.profileSectionCard}>
                <View style={styles.profileSectionHeaderRow}>
                  <Text style={styles.profileSectionTitle}>
                    Gói tập hiện tại
                  </Text>
                  {(() => {
                    const badge =
                      PROFILE_STATUS_BADGES[
                        profileMembership.state || "NONE"
                      ] ?? PROFILE_STATUS_BADGES.NONE;
                    return (
                      <View
                        style={[
                          styles.profileStatusBadge,
                          { backgroundColor: badge.bg },
                        ]}
                      >
                        <Text
                          style={[
                            styles.profileStatusBadgeText,
                            { color: badge.fg },
                          ]}
                        >
                          {badge.label}
                        </Text>
                      </View>
                    );
                  })()}
                </View>

                <View style={styles.profileDivider} />

                <View style={styles.profileInfoRow}>
                  <Text style={styles.profileInfoLabel}>Tên gói tập</Text>
                  <Text style={styles.profileInfoValue}>
                    {profileMembership.packageName || (profileMembership.state === "NONE" ? "Chưa đăng ký" : "Chưa có thông tin")}
                  </Text>
                </View>

                {profileMembership.startsOn && (
                  <View style={styles.profileInfoRow}>
                    <Text style={styles.profileInfoLabel}>Ngày bắt đầu</Text>
                    <Text style={styles.profileInfoValue}>
                      {profileMembership.startsOn}
                    </Text>
                  </View>
                )}

                {profileMembership.endsInclusive && (
                  <View style={styles.profileInfoRow}>
                    <Text style={styles.profileInfoLabel}>Hạn sử dụng</Text>
                    <Text style={styles.profileInfoValue}>
                      {profileMembership.endsInclusive}
                    </Text>
                  </View>
                )}

                {profileMembership.daysRemaining !== undefined && (
                  <View style={styles.profileInfoRow}>
                    <Text style={styles.profileInfoLabel}>
                      Thời gian còn lại
                    </Text>
                    <Text
                      style={[
                        styles.profileInfoValue,
                        {
                          color:
                            (profileMembership.daysRemaining || 0) > 0
                              ? C.lime
                              : C.coral,
                          fontWeight: "700",
                        },
                      ]}
                    >
                      {profileMembership.daysRemaining > 0
                        ? `${profileMembership.daysRemaining} ngày`
                        : "0 ngày (Hết hạn)"}
                    </Text>
                  </View>
                )}

                <View style={styles.profileInfoRow}>
                  <Text style={styles.profileInfoLabel}>
                    Số buổi trong tháng
                  </Text>
                  <Text style={styles.profileInfoValue}>
                    {typeof profileMembership.sessionsThisMonth === "number" ? `${profileMembership.sessionsThisMonth} buổi` : "Chưa có dữ liệu"}
                  </Text>
                </View>

                <View style={styles.profileInfoRow}>
                  <Text style={styles.profileInfoLabel}>Khung giờ tập</Text>
                  <Text style={styles.profileInfoValue}>
                    {profileMembership.allowedHoursLabel || "Chưa có thông tin"}
                  </Text>
                </View>

                {profileMembership.state === "EXPIRED" && (
                  <Pressable
                    style={[styles.limePillButton, { marginTop: 14 }]}
                    onPress={() => setScreen("05_EXPIRED")}
                  >
                    <Text style={styles.limePillButtonText}>Gia hạn ngay</Text>
                  </Pressable>
                )}
              </View>

              ) : (
                <View style={styles.profileSectionCard}>
                  <Text style={styles.profileSectionTitle}>Gói tập hiện tại</Text>
                  <Text style={[styles.profileInfoLabel, { marginTop: 6 }]}>
                    {profileMembershipError ? "Chưa tải được thông tin gói tập." : "Đang tải thông tin gói tập…"}
                  </Text>
                </View>
              )}
              {/* Thông tin cá nhân (UC04 / UC14) */}
              <View style={styles.profileSectionCard}>
                <View style={styles.profileSectionHeaderRow}>
                  <Text style={styles.profileSectionTitle}>
                    Thông tin cá nhân
                  </Text>
                  {myProfile && (
                    <Pressable
                      accessibilityRole="button"
                      disabled={profileBusy}
                      onPress={() => {
                        setProfileEditing((open) => !open);
                        setProfileError("");
                        setProfileNotice("");
                        if (myProfile) {
                          setProfileNameDraft(myProfile.displayName);
                          setProfileDobDraft(myProfile.dateOfBirth || "");
                          setProfileGenderDraft(myProfile.gender);
                          setProfileAddressDraft(myProfile.address || "");
                        }
                      }}
                    >
                      <Text style={styles.profileEditLink}>
                        {profileEditing ? "Đóng" : "Chỉnh sửa"}
                      </Text>
                    </Pressable>
                  )}
                </View>
                <View style={styles.profileDivider} />

                {profileLoading ? (
                  <ActivityIndicator color={C.lime} />
                ) : profileEditing ? (
                  <View style={{ gap: 10 }}>
                    <View>
                      <Text style={styles.profileFieldLabel}>Họ tên *</Text>
                      <TextInput
                        accessibilityLabel="Họ tên cá nhân"
                        style={styles.profileInput}
                        value={profileNameDraft}
                        onChangeText={setProfileNameDraft}
                        editable={!profileBusy}
                        maxLength={200}
                        placeholder="Nhập họ và tên"
                        placeholderTextColor="#6E7080"
                      />
                    </View>
                    <View>
                      <Text style={styles.profileFieldLabel}>
                        Ngày sinh (YYYY-MM-DD)
                      </Text>
                      <TextInput
                        accessibilityLabel="Ngày sinh cá nhân"
                        style={styles.profileInput}
                        value={profileDobDraft}
                        onChangeText={setProfileDobDraft}
                        editable={!profileBusy}
                        maxLength={10}
                        placeholder="VD: 1998-05-20"
                        placeholderTextColor="#6E7080"
                      />
                    </View>
                    <View>
                      <Text style={styles.profileFieldLabel}>Giới tính</Text>
                      <View style={styles.profileGenderRow}>
                        {(["MALE", "FEMALE", "OTHER"] as const).map((g) => {
                          const selected = profileGenderDraft === g;
                          return (
                            <Pressable
                              key={g}
                              accessibilityRole="button"
                              accessibilityState={{ selected }}
                              disabled={profileBusy}
                              onPress={() => setProfileGenderDraft(g)}
                              style={[
                                styles.profileGenderPill,
                                selected && styles.profileGenderPillActive,
                              ]}
                            >
                              <Text
                                style={[
                                  styles.profileGenderText,
                                  selected && styles.profileGenderTextActive,
                                ]}
                              >
                                {GENDER_LABELS[g]}
                              </Text>
                            </Pressable>
                          );
                        })}
                      </View>
                    </View>
                    <View>
                      <Text style={styles.profileFieldLabel}>Địa chỉ</Text>
                      <TextInput
                        accessibilityLabel="Địa chỉ cá nhân"
                        style={styles.profileInput}
                        value={profileAddressDraft}
                        onChangeText={setProfileAddressDraft}
                        editable={!profileBusy}
                        maxLength={500}
                        placeholder="Nhập địa chỉ"
                        placeholderTextColor="#6E7080"
                      />
                    </View>
                    {profileError ? (
                      <Text style={styles.profileErrorText}>{profileError}</Text>
                    ) : null}
                    <Pressable
                      accessibilityRole="button"
                      disabled={profileBusy}
                      style={[
                        styles.profileSaveBtn,
                        profileBusy && { opacity: 0.6 },
                      ]}
                      onPress={() => void saveMyProfile()}
                    >
                      {profileBusy ? (
                        <ActivityIndicator color={C.ink} />
                      ) : (
                        <Text style={styles.profileSaveBtnText}>
                          Lưu thông tin cá nhân
                        </Text>
                      )}
                    </Pressable>
                  </View>
                ) : (
                  <>
                    {profileNotice ? (
                      <Text style={styles.profileSuccessText}>
                        {profileNotice}
                      </Text>
                    ) : null}
                    {profileError ? (
                      <Text style={styles.profileErrorText}>{profileError}</Text>
                    ) : null}
                    <View style={styles.profileInfoRow}>
                      <Text style={styles.profileInfoLabel}>Ngày sinh</Text>
                      <Text style={styles.profileInfoValue}>
                        {myProfile?.dateOfBirth || "Chưa cập nhật"}
                      </Text>
                    </View>
                    <View style={styles.profileInfoRow}>
                      <Text style={styles.profileInfoLabel}>Giới tính</Text>
                      <Text style={styles.profileInfoValue}>
                        {myProfile?.gender
                          ? GENDER_LABELS[myProfile.gender]
                          : "Chưa cập nhật"}
                      </Text>
                    </View>
                    <View style={styles.profileInfoRow}>
                      <Text style={styles.profileInfoLabel}>Địa chỉ</Text>
                      <Text style={styles.profileInfoValue}>
                        {myProfile?.address || "Chưa cập nhật"}
                      </Text>
                    </View>
                  </>
                )}
              </View>

              {/* Thông tin tài khoản & Bảo mật (RUP SAD UC01) */}
              <View style={styles.profileSectionCard}>
                <View style={styles.profileSectionHeaderRow}>
                  <Text style={styles.profileSectionTitle}>
                    Tài khoản & Bảo mật
                  </Text>
                  <Pressable
                    accessibilityRole="button"
                    disabled={passwordBusy}
                    onPress={() => {
                      if (passwordEditing) {
                        resetPasswordForm();
                      } else {
                        setPasswordEditing(true);
                        setPasswordError("");
                        setPasswordNotice("");
                      }
                    }}
                  >
                    <Text style={styles.profileEditLink}>
                      {passwordEditing ? "Đóng" : "Đổi mật khẩu"}
                    </Text>
                  </Pressable>
                </View>
                <View style={styles.profileDivider} />

                {!passwordEditing && passwordNotice ? (
                  <Text style={styles.profileSuccessText}>
                    {passwordNotice}
                  </Text>
                ) : null}

                <View style={styles.profileInfoRow}>
                  <Text style={styles.profileInfoLabel}>Email</Text>
                  <Text style={styles.profileInfoValue}>
                    {(myProfile ? myProfile.email : session?.user.email) || "Chưa cung cấp"}
                  </Text>
                </View>

                <View style={styles.profileInfoRow}>
                  <Text style={styles.profileInfoLabel}>Số điện thoại</Text>
                  <Text style={styles.profileInfoValue}>
                    {(myProfile ? myProfile.phone : session?.user.phone) || "Chưa cung cấp"}
                  </Text>
                </View>

                {passwordEditing && (
                  <>
                    <View style={styles.profileDivider} />
                    <View style={{ gap: 10, marginTop: 4 }}>
                      {(
                        [
                          {
                            key: "current" as const,
                            label: "Mật khẩu hiện tại *",
                            value: currentPasswordDraft,
                            setValue: setCurrentPasswordDraft,
                            placeholder: "Nhập mật khẩu hiện tại hoặc tạm",
                            autoComplete: "current-password" as const,
                          },
                          {
                            key: "next" as const,
                            label: "Mật khẩu mới *",
                            value: newPasswordDraft,
                            setValue: setNewPasswordDraft,
                            placeholder: "Tối thiểu 8 ký tự mạnh",
                            autoComplete: "new-password" as const,
                          },
                          {
                            key: "confirm" as const,
                            label: "Xác nhận mật khẩu mới *",
                            value: confirmPasswordDraft,
                            setValue: setConfirmPasswordDraft,
                            placeholder: "Nhập lại mật khẩu mới",
                            autoComplete: "new-password" as const,
                          },
                        ] as const
                      ).map((field) => {
                        const shown = !!passwordVisible[field.key];
                        return (
                          <View key={field.key}>
                            <Text style={styles.profileFieldLabel}>
                              {field.label}
                            </Text>
                            <View style={styles.passwordInputRow}>
                              <TextInput
                                accessibilityLabel={field.label.replace(" *", "")}
                                style={styles.passwordInputFlex}
                                value={field.value}
                                onChangeText={field.setValue}
                                editable={!passwordBusy}
                                secureTextEntry={!shown}
                                autoCapitalize="none"
                                autoCorrect={false}
                                autoComplete={field.autoComplete}
                                placeholder={field.placeholder}
                                placeholderTextColor="#6E7080"
                              />
                              <Pressable
                                accessibilityRole="button"
                                accessibilityLabel={`${shown ? "Ẩn" : "Hiện"} ${field.label.replace(" *", "").toLowerCase()}`}
                                disabled={passwordBusy}
                                style={styles.passwordEyeBtn}
                                onPress={() =>
                                  setPasswordVisible((prev) => ({
                                    ...prev,
                                    [field.key]: !prev[field.key],
                                  }))
                                }
                              >
                                <Feather
                                  name={shown ? "eye-off" : "eye"}
                                  size={18}
                                  color="#8C8E9B"
                                  accessible={false}
                                />
                              </Pressable>
                            </View>
                          </View>
                        );
                      })}
                      <Text style={styles.passwordHintText}>
                        Gồm ít nhất 8 ký tự: chữ hoa, chữ thường, số và ký tự đặc biệt.
                      </Text>
                      {passwordError ? (
                        <Text
                          accessibilityRole="alert"
                          style={styles.profileErrorText}
                        >
                          {passwordError}
                        </Text>
                      ) : null}
                      <Pressable
                        accessibilityRole="button"
                        disabled={passwordBusy}
                        style={[
                          styles.profileSaveBtn,
                          passwordBusy && { opacity: 0.6 },
                        ]}
                        onPress={() => void submitChangePassword()}
                      >
                        {passwordBusy ? (
                          <ActivityIndicator color={C.ink} />
                        ) : (
                          <Text style={styles.profileSaveBtnText}>
                            Lưu mật khẩu mới
                          </Text>
                        )}
                      </Pressable>
                    </View>
                  </>
                )}
              </View>

              {/* Nút thao tác Đăng xuất */}
              <Pressable
                style={styles.profileLogoutButton}
                accessibilityRole="button"
                accessibilityLabel="Đăng xuất khỏi thiết bị"
                disabled={loading}
                onPress={() => void logout()}
              >
                <Text style={styles.profileLogoutText}>
                  Đăng xuất khỏi thiết bị
                </Text>
              </Pressable>
            </ScrollView>

            <BottomNavigation
              activeIndex={3}
              onSelectTab={handleBottomDockSelect}
            />
          </View>
        )}
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: C.phoneBg,
  },
  darkScreenRoot: {
    flex: 1,
    backgroundColor: C.phoneBg,
  },
  darkScrollContent: {
    paddingHorizontal: 22,
    paddingTop: 44,
    paddingBottom: 108,
  },
  fourDotsHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 14,
  },
  fourDotsTitle: {
    fontSize: 22,
    fontWeight: "700",
    color: C.white,
  },
  fourDotsBtn: {
    width: 24,
    height: 24,
    justifyContent: "center",
    alignItems: "center",
  },
  fourDotsGrid: {
    width: 16,
    height: 16,
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    alignContent: "space-between",
  },
  dot5: {
    width: 5,
    height: 5,
    borderRadius: 2.5,
    backgroundColor: C.white,
  },
  topoRing: {
    position: "absolute",
    borderWidth: 1.5,
    borderColor: "rgba(255,255,255,0.26)",
  },
  athletePortrait: {
    position: "absolute",
    bottom: -4,
    width: 98,
    height: 118,
    borderRadius: 20,
    borderWidth: 1.5,
    borderColor: "rgba(255,255,255,0.35)",
  },
  whiteCircleBadge: {
    position: "absolute",
    top: 12,
    right: 12,
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: C.white,
    alignItems: "center",
    justifyContent: "center",
    elevation: 4,
  },
  whiteBadgeBig: {
    fontSize: 13,
    fontWeight: "700",
    color: C.ink,
  },
  whiteBadgeSmall: {
    fontSize: 9,
    fontWeight: "600",
    color: C.inkSoft,
  },
  blackMetricPill: {
    width: 116,
    height: 44,
    borderRadius: 999,
    backgroundColor: C.ink,
    alignItems: "center",
    justifyContent: "center",
  },
  blackPillMain: {
    fontSize: 15,
    fontWeight: "700",
    color: C.white,
  },
  blackPillSub: {
    fontSize: 8.5,
    fontWeight: "700",
    letterSpacing: 0.6,
  },
  fullBleedRoot: {
    flex: 1,
    backgroundColor: C.phoneBg,
  },
  photoBackdropWrap: {
    height: 430,
    width: "100%",
    backgroundColor: "#1C1E24",
    position: "relative",
  },
  photoBackdropImage: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    width: "100%",
    height: "100%",
  },
  photoDarkOverlay: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: "rgba(15,15,20,0.32)",
  },
  bleedTopRow: {
    marginTop: 48,
    paddingHorizontal: 22,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
  },
  bleedTopTitle: {
    fontSize: 22,
    fontWeight: "700",
    color: C.white,
  },
  bleedTopSub: {
    fontSize: 12,
    fontWeight: "500",
    color: "#E4E4EE",
    marginTop: 4,
  },
  topCircleBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: C.white,
    alignItems: "center",
    justifyContent: "center",
    elevation: 5,
  },
  topCircleBtnText: {
    fontSize: 12,
    fontWeight: "700",
    color: C.ink,
  },
  bleedRightMeterCol: {
    position: "absolute",
    right: 22,
    top: 114,
    alignItems: "flex-end",
  },
  bleedMeterBig: {
    fontSize: 18,
    fontWeight: "700",
    color: C.white,
  },
  bleedMeterSub: {
    fontSize: 11,
    fontWeight: "500",
    color: "#E4E4EE",
    marginTop: 2,
    marginBottom: 10,
  },
  vMeterPill: {
    width: 38,
    height: 92,
    borderRadius: 999,
    backgroundColor: C.white,
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    elevation: 6,
  },
  vMeterBar: {
    width: 22,
    height: 6,
    borderRadius: 3,
  },
  whiteBottomSheet: {
    flex: 1,
    marginTop: -28,
    backgroundColor: C.white,
    borderTopLeftRadius: 34,
    borderTopRightRadius: 34,
    paddingHorizontal: 22,
    paddingTop: 12,
  },
  sheetDragHandle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: "#D0D0DA",
    alignSelf: "center",
    marginBottom: 14,
  },
  loginTitleRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 14,
  },
  sheetHeading: {
    fontSize: 22,
    fontWeight: "700",
    color: C.ink,
  },
  forgotPwdText: {
    fontSize: 12,
    fontWeight: "600",
    color: "#6E5DCF",
  },
  loginInputBox: {
    height: 62,
    borderRadius: 18,
    backgroundColor: C.softGray,
    borderWidth: 1.5,
    borderColor: "#E0E0EA",
    paddingHorizontal: 16,
    justifyContent: "center",
    marginBottom: 12,
  },
  loginInputLabel: {
    fontSize: 10,
    fontWeight: "700",
    color: "#767686",
  },
  loginInputValue: {
    fontSize: 15,
    fontWeight: "700",
    color: C.ink,
    paddingVertical: 2,
  },
  loginErrorText: {
    fontSize: 12,
    fontWeight: "600",
    color: "#E0485C",
    marginBottom: 8,
  },
  limePillButton: {
    height: 54,
    borderRadius: 999,
    backgroundColor: C.lime,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 6,
    elevation: 4,
  },
  limePillButtonText: {
    fontSize: 15,
    fontWeight: "700",
    color: C.ink,
  },
  loginFooterNote: {
    fontSize: 11.5,
    fontWeight: "500",
    color: "#848494",
    textAlign: "center",
    marginTop: 16,
  },
  homeTopRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 18,
  },
  avatarWrap: {
    width: 46,
    height: 46,
    borderRadius: 23,
    borderWidth: 2,
    borderColor: C.lime,
    overflow: "hidden",
    backgroundColor: "#2A2A34",
    alignItems: "center",
    justifyContent: "center",
  },
  hiMemberTitle: {
    fontSize: 17,
    fontWeight: "700",
    color: C.white,
  },
  hiMemberSub: {
    fontSize: 12,
    fontWeight: "500",
    color: "#B8B8C6",
    marginTop: 2,
  },
  bellBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: "#25252E",
    borderWidth: 1,
    borderColor: "#363644",
    alignItems: "center",
    justifyContent: "center",
  },
  heroCard166: {
    height: 166,
    borderRadius: 28,
    padding: 18,
    overflow: "hidden",
    position: "relative",
    marginBottom: 16,
  },
  heroCard188: {
    height: 188,
    borderRadius: 28,
    padding: 18,
    overflow: "hidden",
    position: "relative",
    marginBottom: 16,
  },
  pctRingBadge: {
    position: "absolute",
    top: 14,
    right: 14,
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: "rgba(255,255,255,0.35)",
    borderWidth: 2,
    borderColor: C.ink,
    alignItems: "center",
    justifyContent: "center",
  },
  pctRingText: {
    fontSize: 11,
    fontWeight: "700",
    color: C.ink,
  },
  heroCardSubLabel: {
    fontSize: 12,
    fontWeight: "600",
    color: C.inkSoft,
  },
  heroCardMainTitle: {
    fontSize: 22,
    fontWeight: "700",
    color: C.ink,
    marginTop: 2,
  },
  heroCardMeta: {
    fontSize: 12,
    fontWeight: "600",
    color: C.inkSoft,
    marginTop: 4,
  },
  heroPillAnchor: {
    position: "absolute",
    left: 18,
    bottom: 18,
  },
  heroPillAnchor188: {
    position: "absolute",
    left: 18,
    bottom: 22,
  },
  sectionTitle18: {
    fontSize: 18,
    fontWeight: "700",
    color: C.white,
    marginBottom: 12,
  },
  filterTrack: {
    height: 40,
    borderRadius: 999,
    backgroundColor: "#1B1B20",
    borderWidth: 1,
    borderColor: C.strokeDark,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 4,
    marginBottom: 14,
  },
  filterPill: {
    flex: 1,
    height: 32,
    borderRadius: 999,
    alignItems: "center",
    justifyContent: "center",
  },
  filterPillActive: {
    backgroundColor: C.white,
  },
  filterPillText: {
    fontSize: 11.5,
    fontWeight: "500",
    color: C.mutedOnDark,
  },
  filterPillTextActive: {
    fontSize: 11.5,
    fontWeight: "700",
    color: C.ink,
  },
  card174: {
    height: 174,
    borderRadius: 28,
    padding: 18,
    overflow: "hidden",
    position: "relative",
    marginBottom: 14,
    justifyContent: "space-between",
  },
  card174Title: {
    fontSize: 19,
    fontWeight: "700",
    color: C.ink,
  },
  card174RightBottom: {
    alignSelf: "flex-end",
    alignItems: "flex-end",
  },
  translucentTag: {
    paddingHorizontal: 14,
    height: 24,
    borderRadius: 999,
    backgroundColor: "rgba(20,20,22,0.14)",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 6,
  },
  translucentTagText: {
    fontSize: 10,
    fontWeight: "700",
    color: C.ink,
  },
  card174RightDesc: {
    fontSize: 12,
    fontWeight: "700",
    color: C.ink,
    textAlign: "right",
    lineHeight: 17,
  },
  monthRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 10,
  },
  monthTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: "#E4E4EE",
  },
  arrowsPill: {
    width: 64,
    height: 30,
    borderRadius: 999,
    backgroundColor: C.white,
    alignItems: "center",
    justifyContent: "center",
  },
  arrowsPillText: {
    fontSize: 14,
    fontWeight: "700",
    color: C.ink,
  },
  weekStrip: {
    height: 62,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 12,
  },
  weekDayCol: {
    width: 44,
    alignItems: "center",
  },
  weekDowText: {
    fontSize: 11,
    fontWeight: "600",
    color: C.mutedOnDark,
    marginBottom: 6,
  },
  weekDomCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  weekDomText: {
    fontSize: 13,
    fontWeight: "700",
    color: "#E2E2EC",
  },
  limeBanner126: {
    height: 126,
    borderRadius: 26,
    backgroundColor: C.lime,
    padding: 18,
    overflow: "hidden",
    position: "relative",
    marginBottom: 14,
  },
  limeBannerTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: C.ink,
  },
  limeBannerSub: {
    fontSize: 12,
    fontWeight: "600",
    color: C.inkSoft,
    marginTop: 4,
  },
  openQrBlackPill: {
    marginTop: 12,
    width: 148,
    height: 32,
    borderRadius: 999,
    backgroundColor: C.ink,
    alignItems: "center",
    justifyContent: "center",
  },
  openQrBlackPillText: {
    fontSize: 11,
    fontWeight: "700",
    color: C.lime,
  },
  twoColGrid: {
    flexDirection: "row",
    gap: 14,
    marginBottom: 14,
  },
  miniCard144: {
    flex: 1,
    height: 144,
    borderRadius: 24,
    padding: 16,
    overflow: "hidden",
    position: "relative",
    justifyContent: "space-between",
  },
  miniCard134: {
    flex: 1,
    height: 134,
    borderRadius: 24,
    padding: 16,
    overflow: "hidden",
    position: "relative",
    justifyContent: "space-between",
  },
  miniCardTitle: {
    fontSize: 14.5,
    fontWeight: "700",
    color: C.ink,
  },
  miniCardBigNum: {
    fontSize: 28,
    fontWeight: "700",
    color: C.ink,
  },
  miniCardBigNum26: {
    fontSize: 26,
    fontWeight: "700",
    color: C.ink,
  },
  miniCardBigNum24: {
    fontSize: 24,
    fontWeight: "700",
    color: C.ink,
  },
  miniCardFoot: {
    fontSize: 11,
    fontWeight: "600",
    color: C.inkSoft,
  },
  miniCardBodyText: {
    fontSize: 11,
    fontWeight: "600",
    color: C.inkSoft,
    lineHeight: 15,
  },
  goal96Pill: {
    alignSelf: "flex-end",
    width: 64,
    height: 30,
    borderRadius: 999,
    backgroundColor: "rgba(255,255,255,0.55)",
    alignItems: "center",
    justifyContent: "center",
  },
  goal96Text: {
    fontSize: 12,
    fontWeight: "700",
    color: C.ink,
  },
  donutCard190: {
    height: 190,
    borderRadius: 26,
    backgroundColor: "#1B1B22",
    borderWidth: 1,
    borderColor: "#2D2D38",
    padding: 20,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  donutLegendRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
  },
  donutLegendDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginTop: 5,
  },
  donutLegendTitle: {
    fontSize: 13,
    fontWeight: "700",
    color: C.white,
  },
  donutLegendSub: {
    fontSize: 11,
    color: C.mutedOnDark,
    marginTop: 1,
  },
  donutOuterRing: {
    width: 112,
    height: 112,
    borderRadius: 56,
    flexShrink: 0,
    overflow: "hidden",
    alignItems: "center",
    justifyContent: "center",
    position: "relative",
  },
  donutTopLeftHalf: {
    position: "absolute",
    top: 0,
    left: 0,
    width: 66,
    height: 112,
    backgroundColor: C.lime,
  },
  donutBottomRightHalf: {
    position: "absolute",
    bottom: 0,
    right: 0,
    width: 66,
    height: 70,
    backgroundColor: C.lavender,
  },
  donutInnerHole: {
    width: 58,
    height: 58,
    borderRadius: 29,
    backgroundColor: "#1B1B22",
  },
  qrHeaderStatsRow: {
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 8,
  },
  qrCenterTimerWrap: {
    alignItems: "center",
    justifyContent: "center",
  },
  qrCountdownLabel: {
    fontSize: 12,
    fontWeight: "600",
    color: "#848494",
    marginBottom: 2,
    textAlign: "center",
  },
  qrCenterTimerBox: {
    paddingHorizontal: 20,
    alignItems: "center",
  },
  qrCenterTimerText: {
    fontSize: 34,
    fontWeight: "700",
    color: C.ink,
  },
  qrBox: {
    width: 164,
    height: 164,
    borderRadius: 24,
    backgroundColor: C.ink,
    padding: 14,
    justifyContent: "center",
    alignItems: "center",
    elevation: 6,
  },
  qrGrid: {
    width: 136,
    height: 136,
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 3,
  },
  qrCell: {
    width: 17,
    height: 17,
    borderRadius: 3,
  },
  qrHintCaption: {
    fontSize: 12,
    fontWeight: "600",
    color: "#6E6E7C",
    textAlign: "center",
    marginTop: 10,
    marginBottom: 10,
  },
  softGrayRefreshBtn: {
    height: 46,
    borderRadius: 999,
    backgroundColor: C.softGray,
    alignItems: "center",
    justifyContent: "center",
  },
  softGrayRefreshText: {
    fontSize: 13,
    fontWeight: "700",
    color: C.ink,
  },
  infoDarkCard136: {
    minHeight: 136,
    borderRadius: 26,
    backgroundColor: "#1B1B22",
    borderWidth: 1,
    borderColor: "#2E2E38",
    padding: 20,
    justifyContent: "center",
    gap: 10,
    marginBottom: 18,
  },
  infoBulletWhite: {
    fontSize: 13,
    fontWeight: "600",
    color: C.white,
  },
  guideCoralHeading: {
    fontSize: 14,
    fontWeight: "700",
    color: C.coral,
  },
  guideBodyText: {
    fontSize: 12.5,
    color: "#E2E2EC",
    lineHeight: 18,
  },
  darkSecondaryPillBtn: {
    height: 50,
    borderRadius: 999,
    backgroundColor: "#24242E",
    borderWidth: 1,
    borderColor: "#383846",
    alignItems: "center",
    justifyContent: "center",
    marginTop: 12,
  },
  darkSecondaryPillText: {
    fontSize: 13,
    fontWeight: "700",
    color: C.white,
  },
  profileHeroCard: {
    backgroundColor: "#1E1E24",
    borderRadius: 24,
    padding: 24,
    alignItems: "center",
    marginBottom: 16,
    borderWidth: 1,
    borderColor: "#2A2C34",
  },
  profileAvatarLargeWrap: {
    width: 88,
    height: 88,
    borderRadius: 44,
    position: "relative",
    marginBottom: 12,
    borderWidth: 2,
    borderColor: C.lime,
    backgroundColor: "#2A2A34",
    alignItems: "center",
    justifyContent: "center",
  },
  profileOnlineBadge: {
    position: "absolute",
    bottom: 2,
    right: 2,
    width: 14,
    height: 14,
    borderRadius: 7,
    backgroundColor: C.lime,
    borderWidth: 2,
    borderColor: "#1E1E24",
  },
  profileName: {
    fontSize: 20,
    fontWeight: "800",
    color: C.white,
    letterSpacing: -0.3,
  },
  profileCodePill: {
    backgroundColor: "rgba(221, 247, 99, 0.12)",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
    marginTop: 6,
    marginBottom: 4,
  },
  profileCodeText: {
    color: C.lime,
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 0.5,
  },
  profileSubRole: {
    fontSize: 12,
    color: "#8C8E9B",
  },
  profileSectionCard: {
    backgroundColor: "#1C1D23",
    borderRadius: 20,
    padding: 18,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: "#262832",
  },
  profileSectionHeaderRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  profileSectionTitle: {
    fontSize: 15,
    fontWeight: "700",
    color: C.white,
  },
  profileStatusBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 6,
  },
  profileStatusBadgeText: {
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 0.3,
  },
  profileDivider: {
    height: 1,
    backgroundColor: "#272935",
    marginVertical: 12,
  },
  profileInfoRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 6,
  },
  profileInfoLabel: {
    fontSize: 13,
    color: "#8C8E9B",
  },
  profileInfoValue: {
    fontSize: 13,
    color: C.white,
    fontWeight: "600",
    maxWidth: "60%",
    textAlign: "right",
  },
  profileLogoutButton: {
    height: 52,
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: "#4A2A2A",
    backgroundColor: "rgba(250, 84, 84, 0.08)",
    justifyContent: "center",
    alignItems: "center",
    marginTop: 6,
    marginBottom: 16,
  },
  profileLogoutText: {
    fontSize: 14,
    fontWeight: "700",
    color: "#FF6B6B",
  },
  profileEditLink: {
    fontSize: 13,
    fontWeight: "700",
    color: C.lime,
  },
  profileFieldLabel: {
    fontSize: 12,
    fontWeight: "600",
    color: "#8C8E9B",
    marginBottom: 4,
  },
  profileInput: {
    backgroundColor: "#14151A",
    borderWidth: 1,
    borderColor: "#2C2E3A",
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    color: C.white,
    fontSize: 14,
  },
  profileGenderRow: {
    flexDirection: "row",
    gap: 8,
  },
  profileGenderPill: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#2C2E3A",
    backgroundColor: "#14151A",
    alignItems: "center",
  },
  profileGenderPillActive: {
    backgroundColor: C.lime,
    borderColor: C.lime,
  },
  profileGenderText: {
    color: C.white,
    fontSize: 13,
    fontWeight: "600",
  },
  profileGenderTextActive: {
    color: C.ink,
    fontWeight: "700",
  },
  profileSaveBtn: {
    marginTop: 4,
    height: 44,
    borderRadius: 22,
    backgroundColor: C.lime,
    alignItems: "center",
    justifyContent: "center",
  },
  profileSaveBtnText: {
    color: C.ink,
    fontSize: 14,
    fontWeight: "700",
  },
  profileErrorText: {
    color: "#FF8A8A",
    fontSize: 12,
    lineHeight: 18,
  },
  profileSuccessText: {
    color: C.lime,
    fontSize: 12,
    lineHeight: 18,
    marginBottom: 6,
  },
  profileActionsRow: {
    flexDirection: "row",
    justifyContent: "flex-end",
    marginBottom: 12,
  },
  profileRefreshButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: "#1E1E24",
    borderWidth: 1,
    borderColor: "rgba(208, 253, 62, 0.35)",
  },
  profileRefreshText: {
    color: C.lime,
    fontSize: 12,
    fontWeight: "700",
  },
  profileErrorBanner: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
    backgroundColor: "rgba(255, 107, 107, 0.12)",
    borderWidth: 1,
    borderColor: "rgba(255, 107, 107, 0.35)",
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 12,
  },
  profileErrorBannerText: {
    flex: 1,
    color: "#FF8A8A",
    fontSize: 12,
    lineHeight: 18,
  },
  passwordInputRow: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#14151A",
    borderWidth: 1,
    borderColor: "#2C2E3A",
    borderRadius: 12,
  },
  passwordInputFlex: {
    flex: 1,
    paddingHorizontal: 12,
    paddingVertical: 10,
    color: C.white,
    fontSize: 14,
  },
  passwordEyeBtn: {
    paddingHorizontal: 12,
    paddingVertical: 10,
    justifyContent: "center",
    alignItems: "center",
  },
  passwordHintText: {
    color: "#8C8E9B",
    fontSize: 11,
    lineHeight: 16,
  },
});
