import React, { useEffect, useState } from "react";
import { ActivityIndicator, View } from "react-native";
import { Text } from "@/components/Typo";
import { Stack, useRouter, useSegments } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useFonts } from "expo-font";
import { Manrope_400Regular, Manrope_500Medium, Manrope_600SemiBold } from "@expo-google-fonts/manrope";
import { Michroma_400Regular } from "@expo-google-fonts/michroma";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import { AuthProvider, useAuth } from "@/lib/auth";
import { ConfigProvider, useAppConfig } from "@/lib/app-config";
import * as Store from "@/lib/storage";
import { ToastProvider } from "@/lib/toast";
import { ConfirmProvider } from "@/lib/confirm";
import { UpsellProvider } from "@/lib/upsell";
import { colors } from "@/lib/theme";
import { registerForPush } from "@/lib/push";
import { managerSteps, waiterSteps } from "@/lib/tour-steps";
import { Button } from "@/components/ui";
import { Popup } from "@/components/motion";
import { TourProvider, useTour } from "@/components/Tour";
import { GuideProvider, MiraButton } from "@/components/Guide";
import Plans from "./plans";

const ONBOARDED_KEY = "ts_onboarded";

function Blocked({ icon, title, text, action }: { icon: string; title: string; text: string; action?: React.ReactNode }) {
  return (
    <View style={{ flex: 1, backgroundColor: colors.cream, alignItems: "center", justifyContent: "center", padding: 32, gap: 14 }}>
      <Text style={{ fontSize: 54 }}>{icon}</Text>
      <Text style={{ fontSize: 22, fontWeight: "800", color: colors.ink, textAlign: "center" }}>{title}</Text>
      <Text style={{ fontSize: 15, color: colors.muted, textAlign: "center", lineHeight: 22 }}>{text}</Text>
      {action}
    </View>
  );
}

function Gate() {
  const { user, loading, logout, notice, clearNotice } = useAuth();
  const config = useAppConfig();
  const tour = useTour();
  const segments = useSegments();
  const router = useRouter();
  const [onboarded, setOnboarded] = useState<boolean | null>(null);

  useEffect(() => {
    Store.getItem(ONBOARDED_KEY)
      .then((v) => setOnboarded(!!v))
      .catch(() => setOnboarded(true));
  }, [user]);

  useEffect(() => {
    if (loading || onboarded === null) return;
    const top = segments[0] as string | undefined;
    if (!user) {
      const open = ["welcome", "login", "join", "guest", "forgot-password"];
      if (!open.includes(top || "")) router.replace(onboarded ? "/login" : "/welcome");
      return;
    }
    if (user.mustChangePassword) {
      if (top !== "change-password") router.replace("/change-password");
      return;
    }
    if (user.role === "super_admin") {
      if (top !== "unsupported") router.replace("/unsupported");
      return;
    }
    const home = user.role === "waiter" ? "(waiter)" : "(manager)";
    const shared = ["change-password", "join", "plans"];
    if (top !== home && !shared.includes(top || "")) {
      router.replace(user.role === "waiter" ? "/(waiter)" : "/(manager)/(tabs)/orders");
    }
  }, [user, loading, onboarded, segments, router]);

  useEffect(() => {
    if (user && !user.mustChangePassword && user.role !== "super_admin") registerForPush().catch(() => {});
  }, [user]);

  useEffect(() => {
    if (!user) tour.stop();
  }, [user, tour]);

  // First time in: Mira offers a guided tour of the screens this person can use.
  useEffect(() => {
    if (!user || user.mustChangePassword || user.role === "super_admin" || !config.loaded || config.locked) return;
    const t = setTimeout(() => {
      if (user.role === "waiter") tour.startIfNew("install-v2", waiterSteps());
      else tour.startIfNew("install-v2", managerSteps({ guest: config.guest, trial: config.subscription?.status === "trial", maxDishes: config.guestLimits?.dishes }));
    }, 1500);
    return () => clearTimeout(t);
  }, [user, config.loaded, config.locked, config.guest, config.subscription?.status, tour]);

  // Wait for the Super Admin settings so a switched-off screen never flashes before it is hidden.
  const waitingForConfig = !!user && user.role !== "super_admin" && !user.mustChangePassword && !config.loaded;

  if (loading || onboarded === null || waitingForConfig) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.brand, alignItems: "center", justifyContent: "center" }}>
        <ActivityIndicator color="#fff" size="large" />
      </View>
    );
  }

  // The Super Admin can pause the app, switch off one restaurant, or require an update.
  if (user && user.role !== "super_admin") {
    if (config.maintenance) {
      return <Blocked icon="🛠️" title="Back soon" text={config.maintenance} action={<Button title="Check again" onPress={config.refresh} />} />;
    }
    if (config.updateRequired) {
      return (
        <Blocked
          icon="⬆️"
          title="Please update the app"
          text="This version of Table Secret is no longer supported. Install the latest version to continue."
          action={<Button title="Sign out" variant="secondary" onPress={logout} />}
        />
      );
    }
    if (config.disabled) {
      return (
        <Blocked
          icon="⏸️"
          title="App access is turned off"
          text="The Table Secret app is switched off for your restaurant. Please contact your Super Admin."
          action={
            <View style={{ gap: 10, alignSelf: "stretch" }}>
              <Button title="Check again" onPress={config.refresh} />
              <Button title="Sign out" variant="secondary" onPress={logout} />
            </View>
          }
        />
      );
    }
    // Free trial or plan has ended.
    if (config.locked && !user.mustChangePassword) {
      if (user.role === "admin")
        return (
          <SafeAreaView edges={["top"]} style={{ flex: 1, backgroundColor: colors.cream }}>
            <Plans />
          </SafeAreaView>
        );
      return (
        <Blocked
          icon="⏳"
          title="Your restaurant's plan has ended"
          text="Please ask your manager to renew the plan. Orders will be back as soon as it is active."
          action={
            <View style={{ gap: 10, alignSelf: "stretch" }}>
              <Button title="Check again" onPress={config.refresh} />
              <Button title="Sign out" variant="secondary" onPress={logout} />
            </View>
          }
        />
      );
    }
  }

  return (
    <>
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="welcome" />
        <Stack.Screen name="login" />
        <Stack.Screen name="join" />
        <Stack.Screen name="guest" />
        <Stack.Screen name="forgot-password" />
        <Stack.Screen
          name="plans"
          options={{ headerShown: true, title: "Plans & billing", headerRight: () => <MiraButton />, headerTintColor: colors.ink, headerShadowVisible: false, headerTitleStyle: { fontFamily: "Manrope_600SemiBold", fontSize: 17 }, headerStyle: { backgroundColor: colors.cream } }}
        />
        <Stack.Screen
          name="change-password"
          options={{ headerShown: true, title: "Change password", headerRight: () => <MiraButton />, headerTintColor: colors.ink, headerShadowVisible: false, headerTitleStyle: { fontFamily: "Manrope_600SemiBold", fontSize: 17 }, headerStyle: { backgroundColor: colors.cream } }}
        />
        <Stack.Screen name="unsupported" />
        <Stack.Screen name="(waiter)" />
        <Stack.Screen name="(manager)" />
      </Stack>
      <Popup visible={!!notice && !user} icon="🚪" tone="danger" title="You were signed out" text={notice} onClose={clearNotice} actionLabel="OK" />
      <Popup
        visible={!!user && !!config.announcement}
        onClose={config.dismissAnnouncement}
        icon="📣"
        title={config.announcement?.title || "Announcement"}
        text={config.announcement?.text || ""}
      />
    </>
  );
}

export default function RootLayout() {
  const [fontsReady] = useFonts({ Manrope_400Regular, Manrope_500Medium, Manrope_600SemiBold, Michroma_400Regular });
  if (!fontsReady) return <View style={{ flex: 1, backgroundColor: colors.brand }} />;
  return (
    <SafeAreaProvider>
      <StatusBar style="dark" />
      <AuthProvider>
        <ConfigProvider>
          <ToastProvider>
            <ConfirmProvider>
              <TourProvider>
                <UpsellProvider>
                  <GuideProvider>
                    <Gate />
                  </GuideProvider>
                </UpsellProvider>
              </TourProvider>
            </ConfirmProvider>
          </ToastProvider>
        </ConfigProvider>
      </AuthProvider>
    </SafeAreaProvider>
  );
}
