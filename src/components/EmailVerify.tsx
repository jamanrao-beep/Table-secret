import React, { useEffect, useState } from "react";
import { View } from "react-native";
import { Text } from "@/components/Typo";
import { api } from "@/lib/api";
import { colors } from "@/lib/theme";
import { Button, Field } from "@/components/ui";

// Proves an email address belongs to the person typing it: we email a 6-digit code, they type it in, and the form gets
// back a proof token to send with the address. Changing the address clears the proof, so a verified address can never be
// swapped for another. (The website has the same component.)
export default function EmailVerify({ email, onProof }: { email: string; onProof: (proof: string) => void }) {
  const clean = email.trim().toLowerCase();
  const valid = /^\S+@\S+\.\S+$/.test(clean);
  const [sentTo, setSentTo] = useState("");
  const [code, setCode] = useState("");
  const [verified, setVerified] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [devCode, setDevCode] = useState("");
  const [wait, setWait] = useState(0);

  // A different address starts again.
  useEffect(() => {
    if (clean !== sentTo && clean !== verified) {
      setSentTo("");
      setCode("");
      setVerified("");
      setError("");
      setDevCode("");
      onProof("");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clean]);
  useEffect(() => {
    if (wait <= 0) return;
    const t = setTimeout(() => setWait(wait - 1), 1000);
    return () => clearTimeout(t);
  }, [wait]);

  async function send() {
    setBusy(true);
    setError("");
    try {
      const d = await api<{ devCode?: string }>("/api/email/code", { method: "POST", body: { email: clean }, noAuthRedirect: true });
      setSentTo(clean);
      setDevCode(d.devCode || "");
      setWait(60);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not send the code.");
    } finally {
      setBusy(false);
    }
  }

  async function verify() {
    setBusy(true);
    setError("");
    try {
      const d = await api<{ proof?: string }>("/api/email/verify", { method: "POST", body: { email: clean, code: code.trim() }, noAuthRedirect: true });
      if (!d.proof) throw new Error("That code is not right.");
      setVerified(clean);
      onProof(d.proof);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not check the code.");
    } finally {
      setBusy(false);
    }
  }

  if (verified && verified === clean) {
    return <Text style={{ color: colors.success, fontWeight: "800", fontSize: 14 }}>✓ Email verified</Text>;
  }
  if (!valid) return null;

  return (
    <View style={{ gap: 8, padding: 12, borderRadius: 14, borderWidth: 1, borderColor: colors.brandLine, backgroundColor: colors.brandSoft }}>
      {sentTo !== clean ? (
        <>
          <Text style={{ color: colors.muted, fontSize: 13 }}>We need to check that this email is really yours. We will send a 6-digit code to it.</Text>
          <Button title="Send me a code" onPress={send} loading={busy} small />
        </>
      ) : (
        <>
          <Text style={{ color: colors.muted, fontSize: 13 }}>
            We sent a 6-digit code to {clean}. It works for 10 minutes. Check your spam folder too.
          </Text>
          {devCode ? <Text style={{ color: "#92400E", fontSize: 12 }}>Test mode: the code is {devCode}</Text> : null}
          <Field label="" value={code} onChangeText={(t) => setCode(t.replace(/\D/g, ""))} keyboardType="number-pad" maxLength={6} placeholder="6-digit code" autoComplete="one-time-code" />
          <View style={{ flexDirection: "row", gap: 8 }}>
            <View style={{ flex: 1 }}>
              <Button title="Verify" onPress={verify} loading={busy} disabled={code.length !== 6} small />
            </View>
            <View style={{ flex: 1 }}>
              <Button title={wait > 0 ? `Resend in ${wait}s` : "Resend code"} variant="secondary" onPress={send} disabled={busy || wait > 0} small />
            </View>
          </View>
        </>
      )}
      {error ? <Text style={{ color: colors.danger, fontSize: 13 }}>{error}</Text> : null}
    </View>
  );
}
