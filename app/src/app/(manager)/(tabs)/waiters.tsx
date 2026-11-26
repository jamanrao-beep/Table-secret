import FeatureGate from "@/components/FeatureGate";
import { shortLogin } from "@/lib/login-id";
import { G } from "@/lib/field-guides";
import React, { useCallback, useEffect, useState } from "react";
import { Share, View } from "react-native";
import { Text } from "@/components/Typo";
import * as Clipboard from "expo-clipboard";
import { useFocusEffect } from "expo-router";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useConfirm } from "@/lib/confirm";
import { useToast } from "@/lib/toast";
import { useAppConfig } from "@/lib/app-config";
import { useUpsell } from "@/lib/upsell";
import { TourTarget } from "@/components/Tour";
import { colors } from "@/lib/theme";
import { Badge, Button, Card, Empty, ErrorText, Field, H2, Loading, Muted, Row, Screen, Sheet } from "@/components/ui";

type Waiter = {
  id: string;
  email: string;
  name: string;
  restaurant_id: string;
  status: "active" | "suspended";
  must_change_password: number;
  created_at: string;
};

type Credentials = { email: string; code: string; temporaryPassword: string } | null;

function generatePass() {
  const chars = "abcdefghjkmnpqrstuvwxyz23456789";
  let p = "";
  for (let i = 0; i < 8; i++) p += chars.charAt(Math.floor(Math.random() * chars.length));
  return p;
}

function WaitersInner() {
  const { user } = useAuth();
  const confirm = useConfirm();
  const toast = useToast();
  const { guest, guestLimits } = useAppConfig();
  const upsell = useUpsell();
  const restaurant = user?.restaurantId || "";
  const restaurantName = user?.restaurantName || restaurant;
  const [waiters, setWaiters] = useState<Waiter[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [name, setName] = useState("");
  // A waiter signs in as username@restaurant-code. The username only has to be free at this restaurant.
  const [username, setUsername] = useState("");
  const [nameMsg, setNameMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pass, setPass] = useState("");
  const [creds, setCreds] = useState<Credentials>(null);
  const [message, setMessage] = useState("");

  useEffect(() => {
    const u = username.trim().toLowerCase();
    if (!u || !restaurant) return setNameMsg(null);
    if (!/^[a-z0-9][a-z0-9._-]{2,29}$/.test(u)) return setNameMsg({ ok: false, text: "Use 3 to 30 letters, numbers, dots or dashes." });
    setNameMsg({ ok: true, text: "Checking…" });
    const t = setTimeout(() => {
      api<{ available?: boolean; reason?: string }>(`/api/usernames/check?username=${encodeURIComponent(u)}`)
        .then((d) => setNameMsg(d.available ? { ok: true, text: `${u} is free at your restaurant ✓` } : d.reason ? { ok: false, text: d.reason } : null))
        .catch(() => setNameMsg(null));
    }, 450);
    return () => clearTimeout(t);
  }, [username, restaurant]);

  const load = useCallback(async () => {
    if (!restaurant) return;
    try {
      const d = await api<{ waiters: Waiter[] }>(`/api/waiters?restaurant=${encodeURIComponent(restaurant)}`);
      setWaiters(d.waiters || []);
      setError("");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load waiters");
    } finally {
      setLoading(false);
    }
  }, [restaurant]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  async function action(body: Record<string, unknown>, success: string) {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const d = await api<any>("/api/waiters", { method: "POST", body: { restaurant, ...body } });
      setMessage(success);
      toast.show(success, "success");
      await load();
      return d;
    } catch (e) {
      setError(e instanceof Error ? e.message : "That didn't work. Please try again.");
      return null;
    } finally {
      setBusy(false);
    }
  }

  async function create() {
    if (guest && !!guestLimits && waiters.length >= guestLimits.waiters)
      return upsell("More staff accounts", `The guest sandbox allows ${guestLimits?.waiters} staff account. Register your restaurant to add your whole team.`);
    if (!username.trim()) return setError("Please enter a username for the waiter.");
    if (nameMsg && !nameMsg.ok && nameMsg.text !== "Checking…") return setError(nameMsg.text);
    const d = await action(
      { action: "create", name: name.trim(), username: username.trim().toLowerCase(), temporary_password: pass.trim() || undefined },
      "Waiter account created successfully."
    );
    if (d) {
      setCreds({ email: d.waiter?.email || "", code: d.waiter?.restaurant_code || restaurant, temporaryPassword: d.waiter?.temporary_password || d.temporary_password });
      setName("");
      setUsername("");
      setNameMsg(null);
      setPass("");
    }
  }

  function toggle(w: Waiter) {
    const next = w.status === "active" ? "suspended" : "active";
    action({ action: "toggle_status", email: w.email, status: next }, `Waiter marked as ${next}.`);
  }

  async function reset(w: Waiter) {
    const ok = await confirm({
      title: "Generate a new temporary password?",
      text: `For ${w.name} (${w.email}). This immediately signs them out of all devices.`,
      confirmLabel: "Reset",
      destructive: true,
    });
    if (!ok) return;
    const d = await action({ action: "reset_password", email: w.email }, "New temporary password generated.");
    if (d) setCreds({ email: w.email, code: restaurant, temporaryPassword: d.temporary_password });
  }

  async function remove(w: Waiter) {
    const ok = await confirm({
      title: "Remove waiter access?",
      text: `Permanently remove ${w.name}. Orders they served are kept.`,
      confirmLabel: "Remove",
      destructive: true,
    });
    if (ok) action({ action: "remove", email: w.email }, "Waiter access removed.");
  }

  const credsText = creds
    ? `Staff Login Details\nRestaurant: ${restaurantName}\nRole: Waiter\nRestaurant code: ${creds.code}\nUsername: ${creds.email.split("@")[0]}\nTemporary Password: ${creds.temporaryPassword}\n\nSign in on the Table Secret app with the restaurant code and username. You will be asked to set a new password.`
    : "";

  return (
    <Screen onRefresh={load}>
      <Card>
        <H2>Add a waiter</H2>
        <Muted small>Waiter accounts can only handle orders and deliveries.</Muted>
        <Field guide={G.waiterName} label="Waiter name" value={name} onChangeText={setName} placeholder="e.g. Rahul Sharma" />
        <Field
          guide={G.waiterEmail}
          label="Username"
          value={username}
          onChangeText={(t) => setUsername(t.toLowerCase().replace(/[^a-z0-9._-]/g, ""))}
          autoCapitalize="none"
          autoCorrect={false}
          placeholder="e.g. rahul"
          maxLength={30}
          hint={nameMsg ? undefined : `Restaurant code: ${restaurant}. Signs in as ${username || "username"}@${restaurant}`}
        />
        {nameMsg ? <Text style={{ fontSize: 13, fontWeight: "700", color: nameMsg.ok ? colors.success : colors.danger }}>{nameMsg.text}</Text> : null}
        <Field
          guide={G.waiterPass}
          label="Temporary password (optional)"
          value={pass}
          onChangeText={setPass}
          autoCapitalize="none"
          hint="Leave blank to generate one automatically."
        />
        <Row>
          <Button title="Generate" variant="secondary" small onPress={() => setPass(generatePass())} />
          <View style={{ flex: 1 }}>
            <TourTarget id="addWaiter">
              <Button
                title={guest && !!guestLimits && waiters.length >= guestLimits.waiters ? "🔒 Create waiter account" : "Create waiter account"}
                onPress={create}
                loading={busy}
              />
            </TourTarget>
          </View>
        </Row>
      </Card>

      <ErrorText>{error}</ErrorText>
      {message ? <Text style={{ color: colors.success, fontWeight: "700" }}>{message}</Text> : null}

      <H2>Waiters ({waiters.length})</H2>
      {loading ? <Loading /> : null}
      {!loading && !waiters.length ? <Empty title="No waiters yet." text="Add your first waiter above." /> : null}

      <TourTarget id="waiterList" style={{ gap: 12 }}>
      {waiters.map((w) => (
        <Card key={w.id}>
          <Row style={{ justifyContent: "space-between", alignItems: "flex-start" }}>
            <View style={{ flex: 1 }}>
              <Text style={{ fontSize: 16, fontWeight: "700", color: colors.ink }}>{w.name || w.email}</Text>
              <Muted small>{shortLogin(w.email)}</Muted>
            </View>
            <Badge
              label={w.status === "active" ? "ACTIVE" : "SUSPENDED"}
              bg={w.status === "active" ? colors.successSoft : colors.dangerSoft}
              fg={w.status === "active" ? colors.success : colors.danger}
            />
          </Row>
          {w.must_change_password === 1 ? <Muted small>Hasn't set a personal password yet.</Muted> : null}
          <Row style={{ flexWrap: "wrap" }}>
            <Button title={w.status === "active" ? "Suspend" : "Activate"} variant="secondary" small onPress={() => toggle(w)} disabled={busy} />
            <Button title="Reset password" variant="secondary" small onPress={() => reset(w)} disabled={busy} />
            <Button title="Remove" variant="danger" small onPress={() => remove(w)} disabled={busy} />
          </Row>
        </Card>
      ))}
      </TourTarget>

      <Sheet visible={!!creds} onClose={() => setCreds(null)} title="Share these login details">
        <Card style={{ backgroundColor: colors.brandSoft }}>
          <Text style={{ color: colors.ink, fontFamily: undefined, lineHeight: 22 }} selectable>
            {credsText}
          </Text>
        </Card>
        <Muted small>This password is shown once. Share it with the waiter privately.</Muted>
        <Button
          title="Copy"
          variant="secondary"
          onPress={async () => {
            await Clipboard.setStringAsync(credsText);
            setMessage("Credentials copied. Share them with the waiter privately.");
            setCreds(null);
          }}
        />
        <Button title="Share…" onPress={() => Share.share({ message: credsText })} />
      </Sheet>
    </Screen>
  );
}

export default function Waiters() {
  return (
    <FeatureGate feature="waiterManagement">
      <WaitersInner />
    </FeatureGate>
  );
}
