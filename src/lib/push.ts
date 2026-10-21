import { Platform } from "react-native";
import * as Device from "expo-device";
import Constants from "expo-constants";
import { api } from "./api";

let Notifications: typeof import("expo-notifications") | null = null;
try {
  Notifications = require("expo-notifications");
} catch (e) {
  console.warn("expo-notifications is not available in this environment:", e);
}

if (Notifications?.setNotificationHandler) {
  try {
    Notifications.setNotificationHandler({
      handleNotification: async () => ({
        shouldShowBanner: true,
        shouldShowList: true,
        shouldPlaySound: true,
        shouldSetBadge: false,
      }),
    });
  } catch (err) {
    console.warn("Failed to set notification handler:", err);
  }
}

let registered = false;
let currentToken = "";

// Registers this phone so the server can send new-order and table-request alerts.
export async function registerForPush() {
  if (registered || Platform.OS === "web" || !Device.isDevice || !Notifications) return;
  try {
    if (Platform.OS === "android") {
      await Notifications.setNotificationChannelAsync("orders", {
        name: "Orders and table requests",
        importance: Notifications.AndroidImportance.MAX,
        vibrationPattern: [0, 300, 200, 300],
        lightColor: "#df4d03",
      });
    }
    const existing = await Notifications.getPermissionsAsync();
    let status = existing.status;
    if (status !== "granted") status = (await Notifications.requestPermissionsAsync()).status;
    if (status !== "granted") return;

    const projectId =
      (Constants.expoConfig?.extra as any)?.eas?.projectId ?? (Constants as any).easConfig?.projectId;
    if (!projectId) return; // Push needs an Expo project id (created by `eas init`).
    const token = (await Notifications.getExpoPushTokenAsync({ projectId })).data;
    await api("/api/push-tokens", { method: "POST", body: { token, platform: Platform.OS } });
    currentToken = token;
    registered = true;
  } catch (err) {
    console.warn("Push notification setup skipped or failed:", err);
  }
}

// Called on sign-out so this phone stops receiving the previous person's alerts.
export async function unregisterPush() {
  if (!currentToken) return;
  try {
    await api("/api/push-tokens", { method: "DELETE", body: { token: currentToken }, noAuthRedirect: true });
  } catch {}
  currentToken = "";
  registered = false;
}
