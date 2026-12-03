import React, { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  AppState,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { CameraView, useCameraPermissions } from "expo-camera";
import { SafeAreaView } from "react-native-safe-area-context";
import { C } from "./theme";

export default function QrScanner({
  onScan,
  onClose,
}: {
  onScan: (value: string) => void;
  onClose: () => void;
}) {
  const [permission, requestPermission, getPermission] = useCameraPermissions({
    get: false,
  });
  const [checked, setChecked] = useState(false);
  const [failed, setFailed] = useState(false);
  const [active, setActive] = useState(AppState.currentState !== "background");
  const scanned = useRef(false);
  useEffect(() => {
    let mounted = true;
    // Some browsers can request a camera but cannot query its permission.
    void getPermission()
      .catch(() => undefined)
      .finally(() => {
        if (mounted) setChecked(true);
      });
    return () => {
      mounted = false;
    };
  }, [getPermission]);
  useEffect(() => {
    const listener = AppState.addEventListener("change", (state) =>
      setActive(state === "active"),
    );
    return () => listener.remove();
  }, []);
  return (
    <Modal animationType="slide" onRequestClose={onClose}>
      <SafeAreaView style={s.screen}>
        <Text accessibilityRole="header" style={s.title}>
          Quét mã QR
        </Text>
        {failed ? (
          <Text accessibilityRole="alert" style={s.hint}>
            Không mở được camera. Bạn có thể quay lại và nhập mã thủ công.
          </Text>
        ) : !checked ? (
          <ActivityIndicator
            accessibilityLabel="Đang kiểm tra quyền camera"
            color={C.lime}
          />
        ) : permission?.granted ? (
          <>
            <Text style={s.hint}>Đưa mã QR vào khung hình.</Text>
            <View style={s.frame}>
              {active && (
                <CameraView
                  style={StyleSheet.absoluteFill}
                  facing="back"
                  barcodeScannerSettings={{ barcodeTypes: ["qr"] }}
                  onMountError={() => setFailed(true)}
                  onBarcodeScanned={({ data }) => {
                    if (scanned.current || !data) return;
                    scanned.current = true;
                    onScan(data);
                  }}
                />
              )}
            </View>
          </>
        ) : (
          <>
            <Text style={s.hint}>
              {permission?.status === "denied"
                ? "Quyền camera đang tắt hoặc thiết bị thiếu camera. Kiểm tra quyền truy cập hoặc quay lại để nhập mã."
                : "Cho phép FitHub dùng camera để đọc mã QR."}
            </Text>
            {permission?.canAskAgain !== false && (
              <Pressable
                style={s.button}
                accessibilityRole="button"
                onPress={() =>
                  void requestPermission().catch(() => setFailed(true))
                }
              >
                <Text style={s.label}>Cho phép dùng camera</Text>
              </Pressable>
            )}
          </>
        )}
        <Pressable
          style={s.button}
          accessibilityRole="button"
          onPress={onClose}
        >
          <Text style={s.label}>Quay lại</Text>
        </Pressable>
      </SafeAreaView>
    </Modal>
  );
}
const s = StyleSheet.create({
  screen: { flex: 1, padding: 20, gap: 16, backgroundColor: C.phoneBg },
  title: { color: C.white, fontWeight: "700", fontSize: 24 },
  hint: { color: C.softGray, fontSize: 16, lineHeight: 24 },
  frame: {
    flex: 1,
    borderWidth: 2,
    borderColor: C.lime,
    borderRadius: 16,
    overflow: "hidden",
  },
  button: {
    minHeight: 48,
    borderRadius: 12,
    padding: 12,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: C.strokeDark,
  },
  label: { color: C.white, fontWeight: "700", fontSize: 16 },
});
