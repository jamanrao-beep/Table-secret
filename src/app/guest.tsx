import React, { useEffect, useState } from "react";
import { G } from "@/lib/field-guides";
import { Pressable, View } from "react-native";
import { Text } from "@/components/Typo";
import { useRouter } from "expo-router";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { colors } from "@/lib/theme";
import { Button, Card, ErrorText, Field, Muted, Screen } from "@/components/ui";
import { FadeIn } from "@/components/motion";
import Robot from "@/components/Robot";
import CodeInput from "@/components/CodeInput";
import { useGuide } from "@/components/Guide";
import Confetti from "@/components/Confetti";

// "Test as guest" is for real people: they prove their email with a 6-digit code, then get a 7-day sandbox.
export default function Guest() {
  const router = useRouter();
  const { startGuest } = useAuth();
  const [step, setStep] = useState<"email" | "code" | "done">("email");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [hint, setHint] = useState("");
  const [wait, setWait] = useState(0);
  useGuide(
    error
      ? error
      : step === "email"
      ? "Tell me who you are and I will email you a 6-digit code. It keeps the guest week for real people, and you get your full guest week."
      : step === "code"
      ? "Check your inbox, it can take a minute. Type the 6 digits here and I will let you straight in."
      : "You are in! I will show you around the app next."
  );

  useEffect(() => {
    if (wait <= 0) return;
    const t = setTimeout(() => setWait((w) => w - 1), 1000);
    return () => clearTimeout(t);
  }, [wait]);

  async function sendCode() {
    if (name.trim().length < 2) return setError("Enter your name.");
    if (phone.trim().length < 6) return setError("Enter a phone number we can reach you on.");
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) return setError("Enter a valid email address, like you@gmail.com.");
    setBusy(true);
    setError("");
    try {
      const d = await api<{ devCode?: string }>("/api/guest/code", { method: "POST", body: { email: email.trim().toLowerCase() }, noAuthRedirect: true });
      setHint(d.devCode ? `Test mode: your code is ${d.devCode}` : "");
      setCode("");
      setStep("code");
      setWait(60);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not send the code.");
    } finally {
      setBusy(false);
    }
  }

  async function verify(value = code) {
    if (value.length !== 6) return setError("Enter all 6 digits.");
    setBusy(true);
    setError("");
    try {
      await startGuest(email, value, name, phone);
      setStep("done");
    } catch (e) {
      setError(e instanceof Error ? e.message : "That code did not work.");
      setBusy(false);
    }
  }

  return (
    <Screen edges={["top", "bottom"]}>
      <Pressable onPress={() => router.back()} hitSlop={12}>
        <Text style={{ color: colors.brandDark, fontWeight: "800", fontSize: 15 }}>← Back</Text>
      </Pressable>

      <View style={{ alignItems: "center", gap: 8, paddingTop: 10 }}>
        <Robot size={96} talking={busy} />
        <Text style={{ fontSize: 24, fontWeight: "800", color: colors.ink, textAlign: "center" }}>
          {step === "email" ? "Try Table Secret as a guest" : step === "code" ? "Check your email" : "Welcome aboard!"}
        </Text>
        <Muted>
          {step === "email"
            ? "Explore a sample restaurant for your guest week. Tell us who you are and confirm your email first."
            : step === "code"
            ? `We sent a 6-digit code to ${email.trim().toLowerCase()}.`
            : "Your guest week has started. Mira will show you around."}
        </Muted>
      </View>

      <ErrorText>{error}</ErrorText>

      {step === "email" ? (
        <FadeIn style={{ gap: 12 }}>
          <Field guide={G.guestName} label="Your name" value={name} onChangeText={setName} autoComplete="name" placeholder="Asha Rao" />
          <Field guide={G.phone} label="Phone number" value={phone} onChangeText={setPhone} keyboardType="phone-pad" autoComplete="tel" placeholder="98765 43210" />
          <Field
            guide={G.guestEmail}
            label="Your Gmail or work email"
            value={email}
            onChangeText={setEmail}
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="email"
            placeholder="you@gmail.com"
            returnKeyType="go"
            onSubmitEditing={sendCode}
          />
          <Button title="Send me a code" onPress={sendCode} loading={busy} />
          <Muted small>We only use these details to reply to you and help you get started.</Muted>
          <Card style={{ backgroundColor: colors.brandSoft, borderColor: colors.brandLine }}>
            <Text style={{ fontWeight: "800", color: colors.ink }}>What you get</Text>
            <Muted small>A sample menu and orders to try, one staff account, and every report. Registering your own restaurant unlocks the rest and starts your free trial.</Muted>
          </Card>
        </FadeIn>
      ) : null}

      {step === "code" ? (
        <FadeIn style={{ gap: 14 }}>
          <CodeInput value={code} onChange={setCode} onComplete={(v) => verify(v)} />
          {hint ? <Muted small>{hint}</Muted> : null}
          <Button title="Verify and enter" onPress={() => verify()} loading={busy} />
          <Button title={wait > 0 ? `Send again in ${wait}s` : "Send the code again"} variant="ghost" disabled={wait > 0} onPress={sendCode} />
          <Button title="Use a different email" variant="ghost" onPress={() => setStep("email")} />
        </FadeIn>
      ) : null}

      <Confetti play={step === "done"} />
    </Screen>
  );
}
