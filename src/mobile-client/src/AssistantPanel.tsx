import React, { useEffect, useRef, useState } from "react";
import * as Crypto from "expo-crypto";
import Feather from "@expo/vector-icons/Feather";
import { ActivityIndicator, Keyboard, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import type { AiChatRequest } from "@fithub/contracts";
import { chatWithExerciseAssistant, getMyAiConversation, MobileApiError } from "./api";
import { MobileBackHeader } from "./MobileBackHeader";
import { formatDateTimeVN } from "./dateFormat";
import { C } from "./theme";
import type { MobileSession } from "./types";

type ChatItem = { id: string; role: "member" | "assistant"; text: string; generatedAt?: string; safetyNotice?: string | null };

function chatError(error: unknown) {
  if (!(error instanceof MobileApiError)) return error instanceof Error ? error.message : "Không thể gửi câu hỏi.";
  if (error.status === 401 || error.status === 403) return "Phiên đăng nhập không còn quyền sử dụng trợ lý. Vui lòng đăng nhập lại hoặc liên hệ hỗ trợ.";
  if (error.body.code === "CONVERSATION_EXPIRED" || error.body.code === "CONVERSATION_NOT_FOUND") {
    return "Phiên trò chuyện cũ đã hết hạn. Bấm thử lại để mở cuộc trò chuyện mới.";
  }
  if (error.status === 404) return "API Trợ lý tập luyện AI chưa được tích hợp trên máy chủ (404).";
  if (error.status === 429 || error.body.code === "AI_RATE_LIMITED") {
    return "Bạn đã gửi quá nhiều câu hỏi liên tiếp. Vui lòng đợi một lát rồi thử lại.";
  }
  if (error.body.code === "AI_UNAVAILABLE" || error.status === 503) return "Trợ lý AI hiện tạm thời không khả dụng. Bạn có thể thử lại.";
  if (error.body.code === "AI_OUTPUT_REJECTED") return "Câu trả lời không vượt qua kiểm tra an toàn. Hãy thử diễn đạt câu hỏi kỹ thuật khác.";
  if (error.body.code === "NETWORK_ERROR" || error.status === 0) return "Mất kết nối mạng. Thử lại sẽ gửi cùng câu hỏi và requestId.";
  return error.body.message;
}

export function AssistantPanel({ baseUrl, session, onBack, backLabel, onNotifications }: {
  baseUrl: string; session: MobileSession; onBack: () => void; backLabel?: string; onNotifications?: () => void;
}) {
  const [text, setText] = useState("");
  const [items, setItems] = useState<ChatItem[]>([]);
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [blocked, setBlocked] = useState(false);
  const pending = useRef<{ body: AiChatRequest; itemId: string } | null>(null);
  const scroll = useRef<React.ComponentRef<typeof ScrollView>>(null);

  useEffect(() => {
    let live = true;
    getMyAiConversation(baseUrl, session)
      .then((res) => {
        if (!live || !res.conversation) return;
        const conv = res.conversation;
        setConversationId((prev) => prev ?? conv.conversationId);
        if (conv.messages.length > 0) {
          setItems((prev) => {
            if (prev.length > 0) return prev;
            return conv.messages.map((m) => ({
              id: m.id,
              role: m.role === "USER" ? "member" : "assistant",
              text: m.content,
              generatedAt: m.createdAt,
              safetyNotice: m.safetyNotice,
            }));
          });
        }
      })
      .catch(() => {
        // Best-effort: lỗi tải lịch sử không chặn người dùng mở câu hỏi mới.
      });
    return () => {
      live = false;
    };
  }, [baseUrl, session.accessToken]);

  async function send(body: AiChatRequest, itemId: string) {
    if (busy || blocked) return;
    setBusy(true); setError("");
    try {
      const response = await chatWithExerciseAssistant(baseUrl, session, body);
      setConversationId(response.conversationId);
      pending.current = null;
      setItems((current) => [...current, {
        id: `${itemId}-answer`, role: "assistant", text: response.answer,
        generatedAt: response.generatedAt, safetyNotice: response.safetyNotice,
      }]);
    } catch (reason) {
      if (reason instanceof MobileApiError && reason.status === 422 && reason.body.code === "SAFETY_REVIEW_REQUIRED") {
        pending.current = null;
        setBlocked(true);
        setError("");
      } else if (
        reason instanceof MobileApiError &&
        ((reason.status === 409 && reason.body.code === "CONVERSATION_EXPIRED") ||
          reason.body.code === "CONVERSATION_NOT_FOUND")
      ) {
        setConversationId(null);
        if (pending.current) {
          pending.current = {
            ...pending.current,
            body: { ...pending.current.body, conversationId: null },
          };
        }
        setError(chatError(reason));
      } else setError(chatError(reason));
    } finally {
      setBusy(false);
      requestAnimationFrame(() => scroll.current?.scrollToEnd({ animated: true }));
    }
  }

  function submit() {
    const message = text.trim();
    if (!message || busy || blocked) return;
    const requestId = Crypto.randomUUID();
    const itemId = requestId;
    const body: AiChatRequest = { requestId, conversationId, message };
    pending.current = { body, itemId };
    setItems((current) => [...current, { id: itemId, role: "member", text: message }]);
    setText("");
    void send(body, itemId);
  }

  const insets = useSafeAreaInsets();
  useEffect(() => {
    const eventName = Platform.OS === "ios" ? "keyboardWillShow" : "keyboardDidShow";
    let timer: ReturnType<typeof setTimeout> | undefined;
    const sub = Keyboard.addListener(eventName, () => {
      scroll.current?.scrollToEnd({ animated: true });
      timer = setTimeout(() => scroll.current?.scrollToEnd({ animated: true }), 120);
    });
    return () => {
      if (timer) clearTimeout(timer);
      sub.remove();
    };
  }, []);

  return <KeyboardAvoidingView style={s.root} enabled={Platform.OS !== "web"} behavior="padding" keyboardVerticalOffset={Platform.OS === "ios" ? insets.top : 0}>
    {!blocked && <View style={s.header}><MobileBackHeader onBack={onBack} backLabel={backLabel} onNotifications={onNotifications} /></View>}
    <View style={s.content}>
      <Text style={s.title}>Trợ lý tập luyện AI</Text>
      <Text style={s.caption}>Hỏi về kỹ thuật và cách tập an toàn. Trợ lý không chẩn đoán y tế, không sửa giáo án hoặc nhật ký.</Text>
      <ScrollView ref={scroll} style={s.messages} contentContainerStyle={s.messageList} keyboardShouldPersistTaps="handled" onContentSizeChange={() => scroll.current?.scrollToEnd({ animated: true })}>
        {!items.length && !blocked && (
          <View style={s.emptyWrap}>
            <Text style={s.empty}>Câu hỏi gợi ý (chạm để điền nhanh):</Text>
            {[
              "Làm sao giữ lưng ổn định khi squat?",
              "Nên nghỉ bao lâu giữa các hiệp tạ nặng?",
            ].map((sample) => (
              <Pressable key={sample} accessibilityRole="button" style={s.sampleChip} onPress={() => setText(sample)}>
                <Text style={s.sampleChipText}>“{sample}”</Text>
              </Pressable>
            ))}
          </View>
        )}
        {items.map((item) => <View key={item.id} style={[s.bubble, item.role === "member" ? s.memberBubble : s.assistantBubble]}>
          <Text style={[s.role, item.role === "member" && s.memberRole]}>{item.role === "member" ? "Bạn" : "Trợ lý"}</Text>
          <Text style={[s.message, item.role === "member" && s.memberMessage]}>{item.text}</Text>
          {item.generatedAt ? <Text style={[s.timestamp, item.role === "member" && s.memberTimestamp]}>{formatDateTimeVN(item.generatedAt)} (giờ Việt Nam)</Text> : null}
          {item.safetyNotice ? <Text style={[s.safetyNotice, item.role === "member" && s.memberSafetyNotice]}>{item.safetyNotice}</Text> : null}
        </View>)}
        {busy && <View style={s.loading}><ActivityIndicator color={C.lime} /><Text style={s.muted}>Trợ lý đang trả lời…</Text></View>}
      </ScrollView>
      {blocked ? <View style={s.blocked} accessibilityRole="alert" testID="assistant-safety-block">
        <Feather name="alert-triangle" size={22} color="#FFD166" />
        <Text style={s.blockedTitle}>Cần hỗ trợ an toàn ngay</Text>
        <Text style={s.blockedText}>Trợ lý không thể tư vấn yêu cầu này. Nếu bạn đang đau, chấn thương hoặc gặp nguy hiểm, hãy dừng tập và liên hệ huấn luyện viên hoặc nhân viên y tế. Không có lựa chọn tiếp tục tư vấn trong phiên này.</Text>
      </View> : <>
        {error ? <View accessibilityLiveRegion="polite" style={s.errorBox}><Text style={s.error}>{error}</Text>
          {pending.current && <Pressable accessibilityRole="button" disabled={busy} onPress={() => void send(pending.current!.body, pending.current!.itemId)}><Text style={s.retry}>Thử lại câu hỏi cũ</Text></Pressable>}
        </View> : null}
        <View style={s.composer}>
          <TextInput accessibilityLabel="Câu hỏi cho trợ lý" value={text} onChangeText={setText} multiline maxLength={1200} editable={!busy} placeholder="Nhập câu hỏi về kỹ thuật tập…" placeholderTextColor="#8E8C98" style={s.input} onSubmitEditing={submit} />
          <Pressable accessibilityRole="button" accessibilityLabel="Gửi câu hỏi" disabled={busy || !text.trim()} onPress={submit} style={[s.send, (busy || !text.trim()) && { opacity: 0.5 }]}>{busy ? <ActivityIndicator color={C.ink} /> : <Feather name="send" size={19} color={C.ink} />}</Pressable>
        </View>
      </>}
    </View>
  </KeyboardAvoidingView>;
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: "#121215" },
  header: { width: "100%", maxWidth: 720, alignSelf: "center", paddingHorizontal: 16 },
  content: { flex: 1, width: "100%", maxWidth: 720, alignSelf: "center", padding: 16, gap: 10 },
  title: { color: "white", fontWeight: "900", fontSize: 26 },
  caption: { color: "#C3C1CC", lineHeight: 19, fontSize: 13 },
  messages: { flex: 1, backgroundColor: "#1B1B22", borderRadius: 18 },
  messageList: { padding: 14, gap: 10, flexGrow: 1 },
  emptyWrap: { gap: 8, marginTop: 8 },
  empty: { color: "#AAA8B4", fontSize: 13 },
  sampleChip: {
    alignSelf: "flex-start",
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 12,
    backgroundColor: "#24242E",
    borderWidth: 1,
    borderColor: "#3D3C49",
  },
  sampleChipText: { color: "#E3E1EC", fontSize: 13 },
  bubble: { maxWidth: "88%", padding: 12, borderRadius: 16, gap: 5 },
  memberBubble: { alignSelf: "flex-end", backgroundColor: "#D2EE64" },
  assistantBubble: { alignSelf: "flex-start", backgroundColor: "#2B2A33", borderWidth: 1, borderColor: "#41404B" },
  role: { color: "#AAA8B4", fontSize: 11, fontWeight: "800" },
  memberRole: { color: "#3B4616" },
  message: { color: "white", lineHeight: 20 },
  memberMessage: { color: "#141416" },
  memberTimestamp: { color: "#434E1E" },
  memberSafetyNotice: { color: "#3B4616" },
  timestamp: { color: "#B3B0BE", fontSize: 10, marginTop: 3 },
  safetyNotice: { color: "#E6D899", fontSize: 12, lineHeight: 17, borderTopWidth: 1, borderColor: "#514936", paddingTop: 7, marginTop: 4 },
  loading: { flexDirection: "row", alignItems: "center", gap: 8, alignSelf: "flex-start", padding: 10 },
  muted: { color: "#C3C1CC", fontSize: 12 },
  errorBox: { backgroundColor: "#291D22", borderRadius: 12, padding: 12, gap: 6 },
  error: { color: "#FF9AA6", fontSize: 13 }, retry: { color: C.lime, fontWeight: "800", paddingVertical: 4 },
  composer: { flexDirection: "row", gap: 9, alignItems: "flex-end" },
  input: { flex: 1, minHeight: 48, maxHeight: 120, color: "white", backgroundColor: "#24232B", borderWidth: 1, borderColor: "#403F49", borderRadius: 14, paddingHorizontal: 13, paddingVertical: 12 },
  send: { width: 48, height: 48, backgroundColor: C.lime, borderRadius: 15, alignItems: "center", justifyContent: "center" },
  blocked: { padding: 17, borderRadius: 16, borderWidth: 1, borderColor: "#936C24", backgroundColor: "#342B1C", gap: 8 },
  blockedTitle: { color: "#FFD166", fontSize: 16, fontWeight: "900" },
  blockedText: { color: "#FFF1CE", fontSize: 13, lineHeight: 19 },
});
