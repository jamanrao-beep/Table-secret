import React from "react";
import { View } from "react-native";
import { Text } from "@/components/Typo";
import { useRouter } from "expo-router";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useConfirm } from "@/lib/confirm";
import { useTour } from "./Tour";
import { managerSteps, waiterSteps } from "@/lib/tour-steps";
import { useAppConfig } from "@/lib/app-config";
import { colors } from "@/lib/theme";
import { Button, Card, H2, Muted, Screen } from "./ui";

export default function AccountPanel() {
  const { user, logout } = useAuth();
  const router = useRouter();
  const confirm = useConfirm();
  const tour = useTour();
  const { guest, guestLimits, subscription } = useAppConfig();
  if (!user) return null;

  // Lost phone or shared device: ends every session for this account, on every device.
  async function signOutEverywhere() {
    const ok = await confirm({
      title: "Sign out of all devices?",
      text: "Everyone using this account, on every phone and computer, will need to sign in again.",
      confirmLabel: "Sign out everywhere",
      cancelLabel: "Cancel",
      destructive: true,
    });
    if (!ok) return;
    try {
      await api("/api/auth/logout", { method: "POST", body: { everywhere: true }, noAuthRedirect: true });
    } catch {}
    logout();
  }

  async function confirmSignOut() {
    const ok = await confirm({
      title: "Sign out?",
      text: "You will need to sign in again to see orders.",
      confirmLabel: "Sign out",
      cancelLabel: "Stay signed in",
      destructive: true,
    });
    if (ok) logout();
  }

  return (
    <Screen>
      <Card>
        <H2>{user.displayName || user.email}</H2>
        <Muted>{user.email}</Muted>
        <View style={{ height: 6 }} />
        <Text style={{ color: colors.ink }}>
          Role: <Text style={{ fontWeight: "700" }}>{user.role === "admin" ? "Restaurant manager" : "Waiter"}</Text>
        </Text>
        <Text style={{ color: colors.ink }}>
          Restaurant: <Text style={{ fontWeight: "700" }}>{user.restaurantName || user.restaurantId || "—"}</Text>
        </Text>
      </Card>
      <Button
        title="✨ Take the tour with Mira"
        variant="secondary"
        onPress={() => {
          router.back();
          setTimeout(
            () => tour.start("install-v2", user.role === "waiter" ? waiterSteps() : managerSteps({ guest, trial: subscription?.status === "trial", maxDishes: guestLimits?.dishes })),
            400
          );
        }}
      />
      <Button title="Change password" variant="secondary" onPress={() => router.push("/change-password")} />
      <Button title="Sign out" variant="danger" onPress={confirmSignOut} />
      <Button title="Sign out of all devices" variant="ghost" onPress={signOutEverywhere} />
      <Muted small>Table Secret by AS 426 Studios</Muted>
    </Screen>
  );
}
