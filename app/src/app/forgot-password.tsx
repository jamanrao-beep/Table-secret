import React, { useEffect, useState } from "react";
import { View } from "react-native";
import { Text } from "@/components/Typo";
import { useRouter } from "expo-router";
import { api } from "@/lib/api";
import * as Store from "@/lib/storage";
import { colors } from "@/lib/theme";
import { Button, ErrorText, Field, PasswordField, Muted, Screen } from "@/components/ui";

// Forgot password: give the restaurant code and username, get a 6-digit code by email, choose a new password.
export default function ForgotPassword() {
  const router = useRouter();
  const [step, setStep] = useState<"ask" | "code" | "done">("ask");
  const [restaurant, setRestaurant] = useState("");
  const [username, setUsername] = useState("");
  const [code, setCode] = useState("");
  const [pw, setPw] = useState("");
  const [pw2, setPw2] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [devCode, setDevCode] = useState("");
  const [wait, setWait] = useState(0);

  useEffect(() => {
    Store.getItem("ts_restaurant_code").then((v) => v && setRestaurant(v)).catch(() => {});
  }, []);
  useEffect(() => {
    if (wait <= 0) return;
    const t = setTimeout(() => setWait(wait - 1), 1000);
    return () => clearTimeout(t);
  }, [wait]);

  const who = { restaurant: restaurant.trim().toLowerCase(), username: username.trim() };

  async function ask() {
    if (!who.username) return setError("Enter your username or login ID.");
    setBusy(true);
    setError("");
    try {
      const d = await api<{ devCode?: string }>("/api/auth/forgot", { method: "POST", body: who, noAuthRedirect: true });
      setDevCode(d.devCode || "");
      setStep("code");
      setWait(60);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not send the code.");
    } finally {
      setBusy(false);
    }
  }

  async function reset() {
    if (code.length !== 6) return setError("Enter the 6-digit code from your email.");
    if (pw.length < 6) return setError("Your new password needs at least 6 characters.");
    if (pw !== pw2) return setError("The two passwords do not match.");
    setBusy(true);
    setError("");
    try {
      await api("/api/auth/reset-password", { method: "POST", body: { ...who, code, newPassword: pw }, noAuthRedirect: true });
      setStep("done");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not reset the password.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen edges={["top", "bottom"]}>
      <View style={{ gap: 6, paddingTop: 28, paddingBottom: 8 }}>
        <Text style={{ fontSize: 22, fontFamily: "display", color: colors.ink }}>{step === "done" ? "Password changed" : "Forgot your password?"}</Text>
        <Muted>
          {step === "ask" && "Tell us who you are and we will email a 6-digit code to the address we have on file."}
          {step === "code" && "If that account has an email on file, we sent a 6-digit code to it. It works for 10 minutes. Check your spam folder too."}
          {step === "done" && "You can sign in with your new password now. You were signed out of other devices."}
        </Muted>
      </View>

      <ErrorText>{error}</ErrorText>

      {step === "ask" ? (
        <>
          <Field label="Restaurant code" hint="Leave empty if you type your full login ID below." value={restaurant} onChangeText={(t) => setRestaurant(t.replace(/\s/g, ""))} autoCapitalize="none" autoCorrect={false} placeholder="e.g. spice-route" />
          <Field label="Username or login ID" value={username} onChangeText={(t) => setUsername(t.replace(/\s/g, ""))} autoCapitalize="none" autoCorrect={false} autoComplete="username" placeholder="e.g. rahul" />
          <Button title="Email me a code" onPress={ask} loading={busy} />
          <Muted small>Waiters do not have an email of their own: ask your manager to reset your password.</Muted>
        </>
      ) : null}

      {step === "code" ? (
        <>
          {devCode ? <Text style={{ color: "#92400E", fontSize: 12 }}>Test mode: the code is {devCode}</Text> : null}
          <Field label="6-digit code" value={code} onChangeText={(t) => setCode(t.replace(/\D/g, ""))} keyboardType="number-pad" maxLength={6} placeholder="123456" autoComplete="one-time-code" />
          <PasswordField label="New password" value={pw} onChangeText={setPw} placeholder="At least 6 characters" />
          <PasswordField label="Confirm new password" value={pw2} onChangeText={setPw2} placeholder="Type it again" />
          <Button title="Change my password" onPress={reset} loading={busy} />
          <Button title={wait > 0 ? `Send a new code in ${wait}s` : "Send a new code"} variant="secondary" onPress={ask} disabled={busy || wait > 0} />
        </>
      ) : null}

      {step === "done" ? <Button title="Go to sign in" onPress={() => router.replace("/login")} /> : null}
      {step !== "done" ? <Button title="Back to sign in" variant="ghost" onPress={() => router.replace("/login")} /> : null}
    </Screen>
  );
}
