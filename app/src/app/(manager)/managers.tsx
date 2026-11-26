import React, { useCallback, useEffect, useState } from "react";
import { View } from "react-native";
import { Text } from "@/components/Typo";
import { api } from "@/lib/api";
import { useAppConfig } from "@/lib/app-config";
import { useAuth } from "@/lib/auth";
import EmailVerify from "@/components/EmailVerify";
import { shortLogin } from "@/lib/login-id";
import { colors } from "@/lib/theme";
import { Badge, Button, Card, Empty, ErrorText, Field, H2, Loading, Muted, Screen } from "@/components/ui";

type Proposal = {
  id: string;
  name: string;
  username: string;
  contact_email: string;
  status: "pending" | "approving" | "approved" | "rejected";
  note: string | null;
  login_email: string | null;
  created_at: string;
};

const STATUS = {
  pending: { label: "WAITING", bg: colors.brandSoft, fg: colors.brandDark },
  approving: { label: "WAITING", bg: colors.brandSoft, fg: colors.brandDark },
  approved: { label: "APPROVED", bg: "#DCFCE7", fg: "#166534" },
  rejected: { label: "NOT APPROVED", bg: "#FEE2E2", fg: "#991B1B" },
} as const;

// A manager asks for another manager. The Super Admin approves on the website before the account exists.
// Waiters are different: a manager adds those straight from the Waiters tab.
export default function ManagersScreen() {
  const { guest } = useAppConfig();
  const { user } = useAuth();
  const code = user?.restaurantId || "";
  const [rows, setRows] = useState<Proposal[] | null>(null);
  const [name, setName] = useState("");
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [emailProof, setEmailProof] = useState("");
  const [phone, setPhone] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState("");
  const [nameMsg, setNameMsg] = useState<{ ok: boolean; text: string } | null>(null);
  // Is this username free at your restaurant? Two people there cannot share one; other restaurants do not matter.
  useEffect(() => {
    const u = username.trim().toLowerCase();
    if (!u || !code) return setNameMsg(null);
    if (!/^[a-z0-9][a-z0-9._-]{2,29}$/.test(u)) return setNameMsg({ ok: false, text: "Use 3 to 30 letters, numbers, dots or dashes." });
    setNameMsg({ ok: true, text: "Checking…" });
    const t = setTimeout(() => {
      api<{ available?: boolean; reason?: string }>(`/api/usernames/check?username=${encodeURIComponent(u)}`)
        .then((d) => setNameMsg(d.available ? { ok: true, text: `${u} is free at your restaurant ✓` } : d.reason ? { ok: false, text: d.reason } : null))
        .catch(() => setNameMsg(null));
    }, 450);
    return () => clearTimeout(t);
  }, [username, code]);

  const load = useCallback(async () => {
    try {
      const d = await api<{ proposals: Proposal[] }>("/api/manager-proposals");
      setRows(d.proposals);
    } catch (e) {
      setRows([]);
      setError(e instanceof Error ? e.message : "Could not load requests.");
    }
  }, []);
  useEffect(() => {
    load();
  }, [load]);

  async function send() {
    setBusy(true);
    setError("");
    setDone("");
    try {
      await api("/api/manager-proposals", { method: "POST", body: { action: "propose", name, username, contactEmail: email, emailProof, phone: phone || undefined } });
      setDone("Request sent. The Super Admin will review it.");
      setName("");
      setUsername("");
      setEmail("");
      setPhone("");
      load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not send the request.");
    } finally {
      setBusy(false);
    }
  }

  if (guest) {
    return (
      <Screen>
        <Card style={{ padding: 24, gap: 8 }}>
          <H2>Register to add managers</H2>
          <Muted>Guest mode is for trying the app. Register your restaurant to ask for more managers.</Muted>
        </Card>
      </Screen>
    );
  }

  return (
    <Screen>
      <Card style={{ gap: 10 }}>
        <H2>Ask for another manager</H2>
        <Muted>A new manager can run the restaurant with you. The Super Admin checks every request before the account is made. To add a waiter, no approval is needed: use the Waiters tab.</Muted>
        <Field label="Their name" value={name} onChangeText={setName} placeholder="e.g. Rahul Sharma" />
        <Field
          label="Username they will use"
          hint={nameMsg ? undefined : `They sign in as ${username || "username"}@${code}`}
          value={username}
          onChangeText={(t) => setUsername(t.toLowerCase())}
          autoCapitalize="none"
          autoCorrect={false}
          placeholder="e.g. rahul"
        />
        {nameMsg ? <Text style={{ fontSize: 13, fontWeight: "700", color: nameMsg.ok ? colors.success : colors.danger }}>{nameMsg.text}</Text> : null}
        <Field
          label="Their real email"
          hint="Login details are sent here once approved."
          value={email}
          onChangeText={setEmail}
          autoCapitalize="none"
          keyboardType="email-address"
          placeholder="rahul@gmail.com"
        />
        <EmailVerify email={email} onProof={setEmailProof} />
        <Field label="Phone (optional)" value={phone} onChangeText={setPhone} keyboardType="phone-pad" placeholder="98765 43210" />
        <ErrorText>{error}</ErrorText>
        {done ? <Text style={{ color: "#166534", fontWeight: "800" }}>{done}</Text> : null}
        <Button title="Send for approval" onPress={send} loading={busy} disabled={!name.trim() || !username.trim() || !email.trim() || !emailProof} />
      </Card>

      <H2>Your requests</H2>
      {rows === null ? (
        <Loading />
      ) : !rows.length ? (
        <Empty title="No requests yet" text="Requests you send show up here with their status." />
      ) : (
        rows.map((r) => {
          const s = STATUS[r.status] || STATUS.pending;
          return (
            <Card key={r.id} style={{ gap: 4 }}>
              <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
                <Text style={{ fontWeight: "800", color: colors.ink, fontSize: 16 }}>{r.name}</Text>
                <Badge label={s.label} bg={s.bg} fg={s.fg} />
              </View>
              <Muted small>
                {r.status === "approved" && r.login_email ? `Login: ${shortLogin(r.login_email)}` : `Login: ${r.username}@${code}`} · {r.contact_email}
              </Muted>
              {r.status === "rejected" && r.note ? <Muted small>Note: {r.note}</Muted> : null}
            </Card>
          );
        })
      )}
    </Screen>
  );
}
