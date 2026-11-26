import React from "react";
import { Tabs } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useAuth } from "@/lib/auth";
import { colors } from "@/lib/theme";
import { useAppConfig } from "@/lib/app-config";
import { HamburgerButton } from "@/components/Drawer";
import TrialBadge from "@/components/TrialBadge";
import { MiraButton } from "@/components/Guide";
import { View } from "react-native";

// Bottom bar: the things done all day. The menu (top left) holds the rest.
export default function ManagerTabs() {
  const { user } = useAuth();
  const { restaurant: controls } = useAppConfig();
  const title = user?.restaurantName || "Table Secret";
  return (
    <Tabs
      screenOptions={{
        headerStyle: { backgroundColor: "#fff" },
        headerShadowVisible: false,
        headerTintColor: colors.ink,
        headerTitleStyle: { fontFamily: "Manrope_600SemiBold", fontSize: 17, color: colors.ink },
        headerLeft: () => <HamburgerButton />,
        headerRight: () => (
          <View style={{ flexDirection: "row", alignItems: "center", marginRight: 4 }}>
            <TrialBadge />
            <MiraButton />
          </View>
        ),
        tabBarActiveTintColor: colors.brand,
        tabBarInactiveTintColor: colors.muted,
        tabBarLabelStyle: { fontFamily: "Manrope_600SemiBold", fontSize: 12 },
        tabBarStyle: { backgroundColor: "#fff", borderTopColor: colors.line },
        sceneStyle: { backgroundColor: colors.cream },
      }}
    >
      <Tabs.Screen
        name="orders"
        options={{
          title: "Orders",
          headerTitle: title,
          tabBarIcon: ({ color, size }) => <Ionicons name="receipt-outline" color={String(color)} size={size} />,
        }}
      />
      <Tabs.Screen
        name="menu"
        options={{
          title: "Menu",
          headerTitle: "Menu manager",
          href: controls.manager.menuEditing ? undefined : null,
          tabBarIcon: ({ color, size }) => <Ionicons name="restaurant-outline" color={String(color)} size={size} />,
        }}
      />
      <Tabs.Screen
        name="waiters"
        options={{
          title: "Team",
          headerTitle: "Your team",
          href: controls.manager.waiterManagement ? undefined : null,
          tabBarIcon: ({ color, size }) => <Ionicons name="people-outline" color={String(color)} size={size} />,
        }}
      />
      <Tabs.Screen
        name="analytics"
        options={{
          title: "Insights",
          headerTitle: "Insights",
          tabBarIcon: ({ color, size }) => <Ionicons name="stats-chart-outline" color={String(color)} size={size} />,
        }}
      />
    </Tabs>
  );
}
