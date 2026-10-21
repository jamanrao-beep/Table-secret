import React, { useState } from "react";
import { G } from "@/lib/field-guides";
import { Text } from "@/components/Typo";
import { useRouter } from "expo-router";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { colors } from "@/lib/theme";
import { Button, Card, ErrorText, Field, Muted, Screen } from "@/components/ui";
import { useGuide } from "@/components/Guide";

export default function ChangePassword() {
  const { user, applyToken, logout } = useAuth();
  const router = useRouter();
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);
  const forced = !!user?.mustChangePassword;
  useGuide(
    forced
      ? "First time here! The password you were given is temporary. Choose a new one that only you know, at least 6 characters."
      : "Enter your current password, then your new one twice."
  );

  async function submit() {
    if (!current || !next || !confirm) return setError("Please fill all password fields.");
    if (next.length < 6) return setError("New password must be at least 6 characters.");
    if (next !== confirm) return setError("New password and confirmation do not match.");
    setError("");
    setBusy(true);
    try {
      const d = await api<{ token?: string }>("/api/auth/change-password", {
        method: "POST",
        body: { currentPassword: current, newPassword: next },
      });
      if (d.token) await applyToken(d.token);
      setDone(true);
      setCurrent("");
      setNext("");
      setConfirm("");
      if (forced) {
        // First sign-in: go straight to the right home screen once the new password is saved.
        router.replace(user?.role === "waiter" ? "/(waiter)" : "/(manager)/(tabs)/orders");
      } else {
        setTimeout(() => router.back(), 900);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to change password.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen>
      {forced ? (
        <Card style={{ backgroundColor: colors.warnSoft, borderColor: "#f3d68a" }}>
          <Text style={{ color: colors.warn, fontWeight: "700" }}>Set a new password to continue</Text>
          <Muted>Your account uses a temporary password. Choose a new one before using the app.</Muted>
        </Card>
      ) : null}
      <ErrorText>{error}</ErrorText>
      {done ? <Text style={{ color: colors.success, fontWeight: "700" }}>Password updated successfully.</Text> : null}
      <Field guide={G.currentPassword} label="Current password" value={current} onChangeText={setCurrent} secureTextEntry autoCapitalize="none" />
      <Field guide={G.newPassword} label="New password" value={next} onChangeText={setNext} secureTextEntry autoCapitalize="none" hint="At least 6 characters." />
      <Field guide={G.newPassword2} label="Confirm new password" value={confirm} onChangeText={setConfirm} secureTextEntry autoCapitalize="none" />
      <Button title="Update password" onPress={submit} loading={busy} />
      {forced ? <Button title="Sign out" variant="ghost" onPress={logout} /> : null}
    </Screen>
  );
}
