import React, { useCallback, useState } from "react";
import { Pressable, View } from "react-native";
import { Text } from "@/components/Typo";
import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect, useRouter } from "expo-router";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useAppConfig, type ManagerFeatures } from "@/lib/app-config";
import { indiaDate, money } from "@/lib/orders";
import { colors } from "@/lib/theme";
import { Card, Muted, Screen } from "@/components/ui";
import { FadeIn } from "@/components/motion";
import { TourTarget } from "@/components/Tour";

const cards: { path: string; label: string; hint: string; icon: keyof typeof Ionicons.glyphMap; feature: keyof ManagerFeatures }[] = [
  { path: "/(manager)/sales", label: "Monthly sales", hint: "Delivered orders by day", icon: "stats-chart-outline", feature: "sales" },
  { path: "/(manager)/performance", label: "Dish performance", hint: "Best sellers, revenue and ratings", icon: "trending-up-outline", feature: "dishPerformance" },
  { path: "/(manager)/reviews", label: "Customer reviews", hint: "Private feedback inbox", icon: "chatbubbles-outline", feature: "reviews" },
  { path: "/(manager)/insights", label: "Daily insights", hint: "Automatic summaries each day", icon: "sparkles-outline", feature: "dishInsights" },
];

export default function Analytics() {
  const { user } = useAuth();
  const router = useRouter();
  const { restaurant } = useAppConfig();
  const [month, setMonth] = useState<{ orders: number; revenue: number } | null>(null);

  useFocusEffect(
    useCallback(() => {
      if (!user?.restaurantId) return;
      api<{ orders: number; revenue: number }>(`/api/sales?restaurant=${encodeURIComponent(user.restaurantId)}&month=${indiaDate().slice(0, 7)}`)
        .then(setMonth)
        .catch(() => setMonth(null));
    }, [user?.restaurantId])
  );

  const visible = cards.filter((c) => restaurant.manager[c.feature]);

  return (
    <Screen>
      {restaurant.manager.sales ? (
        <FadeIn>
          <Card style={{ backgroundColor: colors.dark, borderColor: colors.dark }}>
            <Text style={{ color: "#ffb88a", fontWeight: "800", fontSize: 12, letterSpacing: 1 }}>THIS MONTH</Text>
            <Text style={{ color: "#fff", fontSize: 30, fontWeight: "800" }}>{month ? money(month.revenue) : "—"}</Text>
            <Text style={{ color: "#d9c4b3" }}>{month ? `${month.orders} delivered order${month.orders === 1 ? "" : "s"}` : "Loading your sales…"}</Text>
          </Card>
        </FadeIn>
      ) : null}

      <TourTarget id="analytics">
        <Card style={{ padding: 0, gap: 0 }}>
          {visible.map((it, i) => (
            <Pressable
              key={it.path}
              onPress={() => router.push(it.path as any)}
              style={({ pressed }) => ({
                flexDirection: "row",
                alignItems: "center",
                gap: 14,
                padding: 16,
                borderTopWidth: i ? 1 : 0,
                borderTopColor: colors.line,
                backgroundColor: pressed ? colors.brandSoft : "transparent",
              })}
            >
              <Ionicons name={it.icon} size={26} color={colors.brand} />
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 16, fontWeight: "700", color: colors.ink }}>{it.label}</Text>
                <Text style={{ color: colors.muted, fontSize: 13 }}>{it.hint}</Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={colors.muted} />
            </Pressable>
          ))}
          {!visible.length ? (
            <View style={{ padding: 20 }}>
              <Muted>The Super Admin has switched these reports off for your restaurant.</Muted>
            </View>
          ) : null}
        </Card>
      </TourTarget>
    </Screen>
  );
}
