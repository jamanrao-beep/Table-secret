import React, { useEffect, useRef, useState } from "react";
import { AppState, Image, Linking, View } from "react-native";
import QRCode from "react-native-qrcode-svg";
import { Text } from "@/components/Typo";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useAppConfig } from "@/lib/app-config";
import { inr, timeLeft, usePlans, type PlanKey } from "@/lib/plans";
import { useUpsell } from "@/lib/upsell";
import TrialGlow from "@/components/TrialGlow";
import { PlanDetail } from "@/components/PlanCard";
import { colors } from "@/lib/theme";
import { Button, Card, Chip, ErrorText, Muted, Screen, Segmented, Sheet } from "@/components/ui";
import { FadeIn, Popup } from "@/components/motion";

export default function Plans() {
  const { user, logout } = useAuth();
  const { guest, subscription, trialLeftMs, locked, refresh } = useAppConfig();
  const upsell = useUpsell();
  const { plans, trial, payOnline, error: plansError, reload } = usePlans();
  const nameOf = (k: string) => plans?.find((p) => p.key === k)?.label || "chosen";
  const [picked, setPicked] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState<PlanKey | "">("");
  const requested = subscription?.requestedPlan || "";
  // After the payment page is opened we watch for the plan to switch on (the server flips it the moment the payment lands).
  const [waiting, setWaiting] = useState<string>("");
  // A one-time UPI QR for the exact amount, shown right here. No redirect to another website.
  const [qr, setQr] = useState<{ id: string; upi: string; imageUrl: string; expiresAt: number; planKey: string } | null>(null);
  const [now, setNow] = useState(Date.now());
  const waitingRef = useRef("");
  waitingRef.current = waiting;

  // Start on the best-value plan, so the choice that helps you most is the first thing you see.
  useEffect(() => {
    if (plans?.length && !plans.some((p) => p.key === picked)) setPicked((plans.find((p) => p.best) || plans[0]).key);
  }, [plans, picked]);
  const plan = plans?.find((p) => p.key === picked) || null;

  useEffect(() => {
    if (!waiting) return;
    const started = Date.now();
    const tick = setInterval(() => {
      refresh();
      if (Date.now() - started > 180000) setWaiting("");
    }, 4000);
    const sub = AppState.addEventListener("change", (s) => {
      if (s === "active") refresh();
    });
    return () => {
      clearInterval(tick);
      sub.remove();
    };
  }, [waiting, refresh]);
  useEffect(() => {
    if (waiting && subscription?.status === "active" && subscription.plan === waiting) {
      setDone(waiting);
      setWaiting("");
    }
  }, [waiting, subscription]);

  // While the QR is open, ask every 3 seconds whether the payment landed, and count down its 15 minutes.
  useEffect(() => {
    if (!qr) return;
    let alive = true;
    const clock = setInterval(() => setNow(Date.now()), 1000);
    const check = setInterval(async () => {
      try {
        const d = await api<{ status: string }>(`/api/payments/status?id=${qr.id}`);
        if (alive && d.status === "paid") {
          setQr(null);
          setDone(qr.planKey);
          refresh();
        }
      } catch {}
    }, 3000);
    return () => {
      alive = false;
      clearInterval(clock);
      clearInterval(check);
    };
  }, [qr?.id, refresh]);

  // The phone showing this screen is the one that has the UPI app, so the QR comes with a button that opens it.
  async function payQr() {
    if (!plan) return;
    if (guest) return upsell("Choosing a plan", `Plans are for registered restaurants. Register yours to get a ${trial ? trial.total : 14}-day free trial first.`);
    if (user?.role !== "admin") return setError("Only the restaurant manager can choose a plan.");
    setBusy(true);
    setError("");
    try {
      const d = await api<{ paymentId: string; upi: string; imageUrl: string; expiresAt: string }>("/api/payments/checkout", { method: "POST", body: { plan: plan.key, mode: "qr" } });
      if (!d.upi && !d.imageUrl) return pay();
      setQr({ id: d.paymentId, upi: d.upi, imageUrl: d.imageUrl, expiresAt: new Date(d.expiresAt).getTime(), planKey: plan.key });
    } catch (e) {
      // QR not switched on for the account: fall back to the hosted payment page.
      if ((e as { code?: string }).code === "qr_unavailable" || (e instanceof Error && /not available/i.test(e.message))) return pay();
      setError(e instanceof Error ? e.message : "Could not start the payment.");
    } finally {
      setBusy(false);
    }
  }

  async function pay() {
    if (!plan) return;
    if (guest) return upsell("Choosing a plan", `Plans are for registered restaurants. Register yours to get a ${trial ? trial.total : 14}-day free trial first.`);
    if (user?.role !== "admin") return setError("Only the restaurant manager can choose a plan.");
    setBusy(true);
    setError("");
    try {
      const d = await api<{ url: string }>("/api/payments/checkout", { method: "POST", body: { plan: plan.key, mode: "link" } });
      setWaiting(plan.key);
      await Linking.openURL(d.url);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not start the payment.");
    } finally {
      setBusy(false);
    }
  }

  async function choose() {
    if (!plan) return;
    if (guest) return upsell("Choosing a plan", `Plans are for registered restaurants. Register yours to get a ${trial ? trial.total : 14}-day free trial first.`);
    if (user?.role !== "admin") return setError("Only the restaurant manager can choose a plan.");
    setBusy(true);
    setError("");
    try {
      await api("/api/subscription", { method: "POST", body: { plan: plan.key } });
      setDone(plan.key);
      refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not send your plan request.");
    } finally {
      setBusy(false);
    }
  }

  const statusText = guest
    ? `You are exploring as a guest. Register to start your ${trial ? trial.total : 14}-day free trial.`
    : locked
    ? "Your access has ended. Choose a plan to keep using Table Secret."
    : subscription?.status === "trial" && trialLeftMs !== null
    ? `Free trial · ${timeLeft(trialLeftMs)} left`
    : subscription?.status === "active"
    ? `${subscription.plan ? nameOf(subscription.plan) : "Your"} plan active until ${subscription.endsAt ? new Date(subscription.endsAt).toLocaleDateString("en-IN", { dateStyle: "medium" }) : "—"}`
    : "Choose the plan that fits you.";

  const showTrial = !!trial && (guest || subscription?.status === "none");
  const isRequested = !!plan && requested === plan.key;

  return (
    <Screen
      footer={
        plan ? (
          <>
            <Button
              title={guest ? "Register to choose" : payOnline ? (waiting ? "Waiting for your payment…" : `Pay ${inr(plan.price)} with UPI`) : isRequested ? "Requested. We will contact you" : `Request the ${plan.label} plan`}
              loading={busy}
              disabled={payOnline ? !!waiting : isRequested}
              onPress={payOnline ? payQr : choose}
            />
            {payOnline && !guest && !waiting ? <Button title="Pay by card or net banking" variant="secondary" onPress={pay} disabled={busy} /> : null}
            <Text style={{ fontSize: 12, color: colors.muted, textAlign: "center", lineHeight: 17 }}>
              {payOnline
                ? waiting
                  ? "Finish the payment in your browser. This screen updates by itself when it goes through."
                  : "Secure payment by Razorpay: UPI, cards and net banking. Your plan switches on as soon as it goes through."
                : "Our team contacts you to complete payment, then activates it. Prices are in Indian rupees."}
            </Text>
          </>
        ) : null
      }
    >
      <View style={{ alignItems: "center", gap: 8, paddingTop: 4 }}>
        <Text style={{ fontSize: 12, fontWeight: "600", letterSpacing: 3, color: colors.brand }}>PLANS AND PRICING</Text>
        <Text style={{ fontSize: 20, lineHeight: 30, fontFamily: "display", color: colors.ink, textAlign: "center" }}>Choose your plan</Text>
      </View>

      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          gap: 10,
          backgroundColor: locked ? colors.dangerSoft : "#fff",
          borderRadius: 14,
          borderWidth: 1,
          borderColor: locked ? "#fca5a5" : colors.line,
          paddingVertical: 12,
          paddingHorizontal: 14,
        }}
      >
        <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: locked ? colors.danger : colors.brand }} />
        <Text style={{ flex: 1, fontSize: 14, color: colors.ink, lineHeight: 20 }}>{statusText}</Text>
      </View>

      {showTrial && trial ? (
        <TrialGlow trial={trial} onPress={() => upsell("Free trial", `Register your restaurant to start your ${trial.total}-day free trial: ${trial.base} days plus a ${trial.bonus}-day welcome bonus.`)} />
      ) : null}

      <ErrorText>{error}</ErrorText>

      {plansError ? (
        <Card>
          <Text style={{ color: colors.danger, fontSize: 14 }}>{plansError}</Text>
          <Button title="Try again" variant="secondary" onPress={reload} />
        </Card>
      ) : null}
      {!plans && !plansError ? <Muted>Loading the plans…</Muted> : null}

      {plans && plans.length > 1 ? (
        plans.length <= 4 ? (
          <Segmented value={picked} onChange={setPicked} items={plans.map((p) => ({ key: p.key, label: p.label }))} />
        ) : (
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
            {plans.map((p) => (
              <Chip key={p.key} label={p.label} selected={p.key === picked} onPress={() => setPicked(p.key)} />
            ))}
          </View>
        )
      ) : null}

      {plan ? (
        <FadeIn key={plan.key}>
          <PlanDetail plan={plan} />
        </FadeIn>
      ) : null}

      {locked ? <Button title="Sign out" variant="ghost" onPress={logout} /> : null}

      <Sheet visible={!!qr} onClose={() => setQr(null)} title="Pay with UPI">
        {qr && plan ? (
          <View style={{ alignItems: "center", gap: 12 }}>
            <Text style={{ color: colors.muted, textAlign: "center" }}>Scan with another phone, or open your UPI app on this one.</Text>
            <View style={{ padding: 12, backgroundColor: "#fff", borderRadius: 16, borderWidth: 1, borderColor: colors.line }}>
              {qr.upi ? <QRCode value={qr.upi} size={200} color={colors.ink} backgroundColor="#fff" /> : <Image source={{ uri: qr.imageUrl }} style={{ width: 200, height: 200 }} resizeMode="contain" />}
            </View>
            <Text style={{ fontSize: 26, fontWeight: "800", color: colors.ink }}>{inr(plan.price)}</Text>
            <Text style={{ color: colors.muted, fontSize: 13 }}>
              {qr.expiresAt - now > 0
                ? `Waiting for your payment… ${Math.floor((qr.expiresAt - now) / 60000)}:${String(Math.floor(((qr.expiresAt - now) % 60000) / 1000)).padStart(2, "0")} left`
                : "This code has expired. Close this and try again."}
            </Text>
            {qr.upi ? <Button title="Open my UPI app" onPress={() => Linking.openURL(qr.upi).catch(() => setError("No UPI app found on this phone. Scan the code from another phone."))} /> : null}
            <Button title="Cancel" variant="ghost" onPress={() => setQr(null)} />
          </View>
        ) : null}
      </Sheet>

      <Popup
        visible={!!done}
        icon="✓"
        tone="success"
        title={payOnline ? "Plan active" : "Plan requested"}
        text={payOnline ? `Payment received. Your ${done ? nameOf(done) : ""} plan is now active.` : `We have noted your ${done ? nameOf(done) : ""} plan request. Our team will contact you shortly to complete the payment and activate it.`}
        onClose={() => setDone("")}
      />
    </Screen>
  );
}
