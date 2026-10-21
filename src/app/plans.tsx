import React, { useEffect, useState } from "react";
import { View } from "react-native";
import { Text } from "@/components/Typo";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useAppConfig } from "@/lib/app-config";
import { timeLeft, usePlans, type PlanKey } from "@/lib/plans";
import { useUpsell } from "@/lib/upsell";
import TrialGlow from "@/components/TrialGlow";
import { PlanDetail } from "@/components/PlanCard";
import { colors } from "@/lib/theme";
import { Button, Card, Chip, ErrorText, Muted, Screen, Segmented } from "@/components/ui";
import { FadeIn, Popup } from "@/components/motion";

export default function Plans() {
  const { user, logout } = useAuth();
  const { guest, subscription, trialLeftMs, locked, refresh } = useAppConfig();
  const upsell = useUpsell();
  const { plans, trial, error: plansError, reload } = usePlans();
  const nameOf = (k: string) => plans?.find((p) => p.key === k)?.label || "chosen";
  const [picked, setPicked] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState<PlanKey | "">("");
  const requested = subscription?.requestedPlan || "";

  // Start on the best-value plan, so the choice that helps you most is the first thing you see.
  useEffect(() => {
    if (plans?.length && !plans.some((p) => p.key === picked)) setPicked((plans.find((p) => p.best) || plans[0]).key);
  }, [plans, picked]);
  const plan = plans?.find((p) => p.key === picked) || null;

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
              title={guest ? "Register to choose" : isRequested ? "Requested. We will contact you" : `Request the ${plan.label} plan`}
              loading={busy}
              disabled={isRequested}
              onPress={choose}
            />
            <Text style={{ fontSize: 12, color: colors.muted, textAlign: "center", lineHeight: 17 }}>
              Our team contacts you to complete payment, then activates it. Prices are in Indian rupees.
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

      <Popup
        visible={!!done}
        icon="✓"
        tone="success"
        title="Plan requested"
        text={`We have noted your ${done ? nameOf(done) : ""} plan request. Our team will contact you shortly to complete the payment and activate it.`}
        onClose={() => setDone("")}
      />
    </Screen>
  );
}
