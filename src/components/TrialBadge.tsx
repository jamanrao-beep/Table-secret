import React from "react";
import { Pressable, View } from "react-native";
import { Text } from "@/components/Typo";
import { useRouter } from "expo-router";
import { useAppConfig } from "@/lib/app-config";
import { timeLeft } from "@/lib/plans";
import { colors } from "@/lib/theme";
import { TourTarget } from "./Tour";

// Top-right chip: the free-trial countdown, the plan, or guest mode.
export default function TrialBadge() {
  const router = useRouter();
  const { guest, subscription, trialLeftMs, guestLeftMs } = useAppConfig();

  let label = "";
  let bg: string = colors.brandSoft;
  let fg: string = colors.brandDark;
  let go = "/plans";
  if (guest) {
    label = guestLeftMs !== null ? `Guest · ${timeLeft(guestLeftMs)}` : "Guest · Register";
    bg = "#efedea";
    fg = colors.ink;
    go = "/join";
  } else if (subscription?.status === "trial" && trialLeftMs !== null) {
    label = `Trial · ${timeLeft(trialLeftMs)}`;
    const urgent = trialLeftMs < 2 * 86400000;
    bg = urgent ? colors.dangerSoft : colors.brandSoft;
    fg = urgent ? colors.danger : colors.brandDark;
  } else if (subscription?.status === "active") {
    label = "Pro plan";
    bg = colors.successSoft;
    fg = colors.success;
  } else {
    return null;
  }

  return (
    <TourTarget id="trial">
      <Pressable
        onPress={() => router.push(go as any)}
        accessibilityRole="button"
        style={{ minHeight: 44, justifyContent: "center", marginRight: 4 }}
      >
        <View style={{ backgroundColor: bg, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 7, borderWidth: 1, borderColor: fg + "22" }}>
          <Text style={{ color: fg, fontWeight: "600", fontSize: 12 }}>{label}</Text>
        </View>
      </Pressable>
    </TourTarget>
  );
}
