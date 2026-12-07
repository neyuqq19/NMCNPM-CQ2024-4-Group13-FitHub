import React, { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Keyboard,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { C } from "./theme";
import Feather from "@expo/vector-icons/Feather";
import {
  EMAIL_REGEX,
  normalizeVnPhone,
  STRONG_PASSWORD_REGEX,
  VN_PHONE_REGEX,
} from "@fithub/contracts";
import {
  MobileApiError,
  loginMobile,
  registerMobile,
} from "./api";
import type { MobileSession } from "./types";
export function AuthPanel({
  baseUrl,
  onAuthenticated,
}: {
  baseUrl: string;
  onAuthenticated: (value: MobileSession) => Promise<void>;
}) {
  const [mode, setMode] = useState<"LOGIN" | "REGISTER">("LOGIN");
  const [identifier, setIdentifier] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [visible, setVisible] = useState<Record<string, boolean>>({});
  const [now, setNow] = useState(Date.now());
  const [lockedUntil, setLockedUntil] = useState(0);
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  function revealFocusedInput() {
    if (Platform.OS === "web" || !Keyboard.isVisible()) return;
    const focused = TextInput.State.currentlyFocusedInput();
    if (focused)
      scrollRef.current?.scrollResponderScrollNativeHandleToKeyboard(
        focused,
        24,
        true,
      );
  }
  useEffect(() => {
    const subscription = Keyboard.addListener(
      "keyboardDidShow",
      revealFocusedInput,
    );
    return () => subscription.remove();
  }, []);
  useEffect(() => {
    if (!lockedUntil) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [lockedUntil]);
  const lockRemaining = Math.max(0, Math.ceil((lockedUntil - now) / 1000));
  function fail(e: unknown) {
    const message =
      e instanceof Error ? e.message : "Không thể hoàn tất yêu cầu.";
    setError(message);
    if (e instanceof MobileApiError && e.body.retryAt) {
      setLockedUntil(Date.parse(e.body.retryAt));
    }
  }
  async function run(action: () => Promise<void>) {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError("");
    try {
      await action();
    } catch (e) {
      fail(e);
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  function switchMode(next: "LOGIN" | "REGISTER") {
    if (busy || mode === next) return;
    setMode(next);
    setVisible({});
    setError("");
    setNotice("");
    setPassword("");
    setConfirmation("");
    setLockedUntil(0);
  }
  async function submit() {
    if (mode === "LOGIN") {
      if (!identifier.trim() || !password) {
        setError("Nhập email/số điện thoại và mật khẩu.");
        return;
      }
      await run(async () => {
        await onAuthenticated(await loginMobile(baseUrl, identifier, password));
        setPassword("");
      });
      return;
    }
    const cleanName = name.trim();
    if (!cleanName) {
      setError("Vui lòng nhập họ tên.");
      return;
    }
    const cleanPhone = normalizeVnPhone(phone);
    if (!VN_PHONE_REGEX.test(cleanPhone)) {
      setError(
        "Số điện thoại phải gồm 10 chữ số hợp lệ (bắt đầu bằng 03, 05, 07, 08, 09).",
      );
      return;
    }
    const cleanEmail = email.trim().toLowerCase();
    if (cleanEmail && !EMAIL_REGEX.test(cleanEmail)) {
      setError("Địa chỉ email không hợp lệ.");
      return;
    }
    if (!STRONG_PASSWORD_REGEX.test(password)) {
      setError(
        "Mật khẩu cần ít nhất 8 ký tự, gồm chữ hoa, chữ thường, số và ký tự đặc biệt.",
      );
      return;
    }
    if (password !== confirmation) {
      setError("Mật khẩu nhập lại không khớp.");
      return;
    }
    await run(async () => {
      const result = await registerMobile(baseUrl, {
        displayName: cleanName,
        phone: cleanPhone,
        ...(cleanEmail ? { email: cleanEmail } : {}),
        password,
        confirmPassword: confirmation,
      });
      setIdentifier(result.phone);
      setMode("LOGIN");
      setVisible({});
      setNotice(
        "Đăng ký tài khoản thành công! Hãy đăng nhập bằng số điện thoại và mật khẩu vừa tạo.",
      );
      setName("");
      setPhone("");
      setEmail("");
      setPassword("");
      setConfirmation("");
    });
  }
  function input(
    label: string,
    value: string,
    setValue: (value: string) => void,
    secret = false,
  ) {
    const lowerLabel = label.toLowerCase();
    const isEmail = !secret && lowerLabel.includes("email");
    const isPhone = !secret && lowerLabel.includes("số điện thoại");
    const isName = !secret && lowerLabel.includes("họ tên");
    return (
      <View style={s.inputBox}>
        <Text style={s.label}>{label}</Text>
        <View style={s.inputRow}>
          <TextInput
            onFocus={() => requestAnimationFrame(revealFocusedInput)}
            accessibilityLabel={label}
            style={[s.input, s.fieldInput]}
            value={value}
            onChangeText={setValue}
            secureTextEntry={secret && !visible[label]}
            autoCapitalize={isName ? "words" : "none"}
            autoCorrect={false}
            editable={!busy}
            keyboardType={
              isEmail ? "email-address" : isPhone ? "phone-pad" : "default"
            }
            autoComplete={
              secret
                ? mode === "REGISTER"
                  ? "new-password"
                  : "current-password"
                : isEmail
                  ? "email"
                  : isPhone
                    ? "tel"
                    : isName
                      ? "name"
                      : "off"
            }
          />
          {secret && (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`${visible[label] ? "Ẩn" : "Hiện"} ${label.toLocaleLowerCase("vi-VN")}`}
              accessibilityState={{
                selected: !!visible[label],
                disabled: busy,
              }}
              disabled={busy}
              onPress={() =>
                setVisible((current) => ({
                  ...current,
                  [label]: !current[label],
                }))
              }
              style={s.eyeButton}
            >
              <Feather
                name={visible[label] ? "eye-off" : "eye"}
                size={21}
                color={C.inkSoft}
                accessible={false}
              />
            </Pressable>
          )}
        </View>
      </View>
    );
  }
  return (
    <ScrollView
      ref={scrollRef}
      onLayout={() => requestAnimationFrame(revealFocusedInput)}
      style={{ flex: 1 }}
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode={Platform.OS === "ios" ? "interactive" : "on-drag"}
      contentContainerStyle={s.content}
    >
      <View
        style={s.tabs}
        accessibilityRole="tablist"
        accessibilityLabel="Chọn đăng nhập hoặc đăng ký"
      >
        {(["LOGIN", "REGISTER"] as const).map((next) => {
          const selected = mode === next;
          return (
            <Pressable
              key={next}
              accessibilityRole="tab"
              aria-selected={selected}
              accessibilityState={{ selected, disabled: busy }}
              disabled={busy}
              onPress={() => switchMode(next)}
              style={[s.tab, selected && s.activeTab]}
            >
              <Text style={[s.tabText, selected && s.activeTabText]}>
                {next === "LOGIN" ? "Đăng nhập" : "Đăng ký"}
              </Text>
            </Pressable>
          );
        })}
      </View>
      {notice ? (
        <Text style={s.success} accessibilityLiveRegion="polite">
          {notice}
        </Text>
      ) : null}
      {mode === "LOGIN" ? (
        <>
          {input("Email hoặc số điện thoại", identifier, setIdentifier)}
          {input("Mật khẩu", password, setPassword, true)}
        </>
      ) : (
        <>
          {input("Họ tên", name, setName)}
          {input("Số điện thoại", phone, setPhone)}
          {input("Email (không bắt buộc)", email, setEmail)}
          {input("Mật khẩu", password, setPassword, true)}
          {input("Nhập lại mật khẩu", confirmation, setConfirmation, true)}
          <Text style={s.hint}>
            Mật khẩu ít nhất 8 ký tự, gồm chữ hoa, chữ thường, số và ký tự đặc
            biệt.
          </Text>
        </>
      )}
      {error ? (
        <Text
          accessibilityRole="alert"
          accessibilityLiveRegion="assertive"
          style={s.error}
        >
          {error}
        </Text>
      ) : null}
      {lockRemaining > 0 ? (
        <Text style={s.error}>Có thể thử lại sau {lockRemaining} giây.</Text>
      ) : null}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={mode === "LOGIN" ? "Đăng nhập" : "Đăng ký"}
        disabled={busy || lockRemaining > 0}
        onPress={() => void submit()}
        style={[s.primary, (busy || lockRemaining > 0) && s.disabled]}
      >
        {busy ? (
          <ActivityIndicator color={C.ink} />
        ) : (
          <Text style={s.primaryText}>
            {mode === "LOGIN" ? "Đăng nhập" : "Đăng ký"}
          </Text>
        )}
      </Pressable>
      {mode === "LOGIN" ? (
        <Text style={s.hint}>
          Quên mật khẩu? Vui lòng liên hệ lễ tân để được hỗ trợ.
        </Text>
      ) : null}
    </ScrollView>
  );
}
const s = StyleSheet.create({
  content: { paddingBottom: 32, gap: 12 },
  tabs: {
    flexDirection: "row",
    padding: 4,
    borderRadius: 28,
    backgroundColor: C.softGray,
    marginBottom: 4,
  },
  tab: {
    flex: 1,
    minHeight: 48,
    borderRadius: 24,
    alignItems: "center",
    justifyContent: "center",
  },
  activeTab: { backgroundColor: C.ink },
  tabText: { fontSize: 17, fontWeight: "700", color: C.inkSoft },
  activeTabText: { color: C.white },
  inputRow: { flexDirection: "row", alignItems: "center", minHeight: 44 },
  fieldInput: { flex: 1, minWidth: 0 },
  eyeButton: {
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
    marginRight: -8,
  },
  heading: { fontSize: 24, fontWeight: "700", color: C.ink, marginBottom: 4 },
  inputBox: {
    backgroundColor: C.softGray,
    borderWidth: 1,
    borderColor: "#dedee7",
    borderRadius: 16,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  label: { fontSize: 12, fontWeight: "600", color: C.inkSoft, marginBottom: 4 },
  input: { color: C.ink, fontSize: 16, minHeight: 32, paddingVertical: 4 },
  otp: { letterSpacing: 8, fontSize: 24, textAlign: "center" },
  primary: {
    minHeight: 52,
    borderRadius: 28,
    backgroundColor: C.lime,
    justifyContent: "center",
    alignItems: "center",
  },
  primaryText: { color: C.ink, fontWeight: "700", fontSize: 16 },
  disabled: { opacity: 0.5 },
  textButton: { minHeight: 44, justifyContent: "center", alignItems: "center" },
  link: {
    color: "#5943ae",
    fontWeight: "600",
    fontSize: 14,
    textAlign: "center",
  },
  hint: { fontSize: 13, color: C.inkSoft, lineHeight: 20 },
  error: { color: "#b42318", fontSize: 13, lineHeight: 20 },
  success: { color: "#087538", fontSize: 13, lineHeight: 20 },
});
