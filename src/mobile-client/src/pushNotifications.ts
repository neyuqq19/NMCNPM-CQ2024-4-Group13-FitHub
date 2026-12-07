import { Platform } from "react-native";
import * as Notifications from "expo-notifications";
import { registerPushDevice } from "./api";
import type { MobileSession, ScreenId } from "./types";

let handlerConfigured = false;

function ensureForegroundHandler() {
  if (handlerConfigured || Platform.OS === "web") return;
  handlerConfigured = true;
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  });
}

export function resolveNotificationScreen(
  data?: Record<string, unknown> | null,
): ScreenId {
  if (data?.targetScreen === "MY_PACKAGE") return "02_MY_PACKAGE";
  if (data?.targetScreen === "PT_APPOINTMENTS") return "10_TRAINERS";
  return "11_NOTIFICATIONS";
}

export async function registerNativePushToken(
  baseUrl: string,
  session: MobileSession,
): Promise<void> {
  if (Platform.OS === "web") return;
  ensureForegroundHandler();
  try {
    if (Platform.OS === "android") {
      await Notifications.setNotificationChannelAsync("default", {
        name: "FitHub Notifications",
        importance: Notifications.AndroidImportance.MAX,
      });
    }

    const current = await Notifications.getPermissionsAsync();
    let finalStatus = current.status;
    if (finalStatus !== "granted") {
      const requested = await Notifications.requestPermissionsAsync();
      finalStatus = requested.status;
    }
    if (finalStatus !== "granted") return;

    const deviceToken = await Notifications.getDevicePushTokenAsync();
    const pushToken =
      typeof deviceToken.data === "string" ? deviceToken.data.trim() : "";
    if (!pushToken) return;

    await registerPushDevice(baseUrl, session, pushToken);
  } catch {
    // Graceful no-op on Expo Go, unsupported simulators, or transient network errors.
  }
}

export function subscribeNotificationTap(
  onNavigate: (screen: ScreenId) => void,
): () => void {
  if (Platform.OS === "web") return () => {};
  ensureForegroundHandler();

  let active = true;
  void Notifications.getLastNotificationResponseAsync()
    .then((response) => {
      if (!active || !response) return;
      const data = response.notification.request.content.data as
        | Record<string, unknown>
        | undefined;
      onNavigate(resolveNotificationScreen(data));
    })
    .catch(() => {});

  const subscription = Notifications.addNotificationResponseReceivedListener(
    (response) => {
      const data = response.notification.request.content.data as
        | Record<string, unknown>
        | undefined;
      onNavigate(resolveNotificationScreen(data));
    },
  );

  return () => {
    active = false;
    subscription.remove();
  };
}
