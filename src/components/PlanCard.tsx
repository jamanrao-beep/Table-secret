import React from "react";
import { Pressable, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { colors } from "@/lib/theme";
import { inr, perMonth, savingPct, type Plan } from "@/lib/plans";
import { Text } from "./Typo";

const FEATURES = ["Unlimited orders and dishes", "Live order alerts on every phone", "Waiter accounts for your team", "Sales, dish performance and reviews", "Your QR code and menu link"];

const length = (months: number) => (months === 1 ? "1 month" : months === 12 ? "12 months" : `${months} months`);

export function BestTag() {
  return (
    <View style={{ borderWidth: 1, borderColor: colors.brand, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 3 }}>
      <Text style={{ color: colors.brand, fontSize: 12, fontWeight: "600", letterSpacing: 1.2 }}>BEST VALUE</Text>
    </View>
  );
}

// The one plan you are looking at. The price is shown per month so plans compare on a single unit.
export function PlanDetail({ plan }: { plan: Plan }) {
  const save = savingPct(plan);
  return (
    <View
      style={{
        backgroundColor: "#fff",
        borderRadius: 24,
        borderWidth: 1,
        borderColor: colors.line,
        padding: 24,
        gap: 16,
        shadowColor: "#1c1917",
        shadowOpacity: 0.06,
        shadowRadius: 14,
        shadowOffset: { width: 0, height: 4 },
        elevation: 2,
      }}
    >
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
        <Text style={{ fontSize: 13, fontWeight: "600", letterSpacing: 1.8, color: colors.muted }}>{plan.label.toUpperCase()}</Text>
        {plan.best ? <BestTag /> : null}
      </View>

      <View style={{ gap: 4 }}>
        <View style={{ flexDirection: "row", alignItems: "flex-end", gap: 6 }}>
          <Text style={{ fontSize: 40, lineHeight: 46, fontWeight: "600", color: colors.ink }}>{inr(perMonth(plan))}</Text>
          <Text style={{ fontSize: 16, color: colors.muted, marginBottom: 7 }}>/ month</Text>
        </View>
        <Text style={{ fontSize: 14, color: colors.muted, lineHeight: 21 }}>
          {plan.months === 1 ? "Billed monthly" : `Billed ${inr(plan.price)} for ${length(plan.months)}`}
          {plan.blurb ? ` · ${plan.blurb}` : ""}
        </Text>
        {save > 0 ? (
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8, marginTop: 4 }}>
            <Text style={{ fontSize: 14, color: colors.muted, textDecorationLine: "line-through" }}>{inr(plan.strike)}</Text>
            <View style={{ backgroundColor: colors.successSoft, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 3 }}>
              <Text style={{ fontSize: 13, fontWeight: "600", color: colors.success }}>
                Save {inr(plan.strike - plan.price)} ({save}%)
              </Text>
            </View>
          </View>
        ) : null}
      </View>

      <View style={{ height: 1, backgroundColor: colors.line }} />
      <View style={{ gap: 10 }}>
        {FEATURES.map((f) => (
          <View key={f} style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
            <Ionicons name="checkmark-circle" size={20} color={colors.success} />
            <Text style={{ fontSize: 15, color: colors.ink }}>{f}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

// A compact radio row for choosing a plan while registering. 64px tall.
export function PlanRow({ plan, selected, onPress }: { plan: Plan; selected?: boolean; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="radio"
      accessibilityState={{ selected: !!selected }}
      style={({ pressed }) => ({
        minHeight: 64,
        flexDirection: "row",
        alignItems: "center",
        gap: 14,
        paddingHorizontal: 16,
        borderRadius: 16,
        borderWidth: selected ? 2 : 1,
        borderColor: selected ? colors.brand : colors.line,
        backgroundColor: selected ? colors.brandSoft : pressed ? "#F5F5F4" : "#fff",
      })}
    >
      <View style={{ width: 22, height: 22, borderRadius: 11, borderWidth: 2, borderColor: selected ? colors.brand : "#A8A29E", alignItems: "center", justifyContent: "center" }}>
        {selected ? <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: colors.brand }} /> : null}
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
          <Text style={{ fontSize: 16, fontWeight: "600", color: colors.ink }}>{plan.label}</Text>
          {plan.best ? <BestTag /> : null}
        </View>
        <Text style={{ fontSize: 13, color: colors.muted }}>
          {inr(plan.price)} for {length(plan.months)}
          {savingPct(plan) > 0 ? ` · save ${savingPct(plan)}%` : ""}
        </Text>
      </View>
      <View style={{ alignItems: "flex-end" }}>
        <Text style={{ fontSize: 17, fontWeight: "600", color: colors.ink }}>{inr(perMonth(plan))}</Text>
        <Text style={{ fontSize: 12, color: colors.muted }}>per month</Text>
      </View>
    </Pressable>
  );
}
