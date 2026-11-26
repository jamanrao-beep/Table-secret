import React from "react";
import { Pressable, View } from "react-native";
import { Text } from "@/components/Typo";
import { Stack, useRouter } from "expo-router";
import { useAuth } from "@/lib/auth";
import { colors } from "@/lib/theme";
import { TourTarget } from "@/components/Tour";
import { MiraButton } from "@/components/Guide";

export default function WaiterLayout() {
  const { user } = useAuth();
  const router = useRouter();
  return (
    <Stack
      screenOptions={{
        headerStyle: { backgroundColor: "#fff" },
        headerShadowVisible: false,
        headerTintColor: colors.ink,
        headerTitleStyle: { fontFamily: "Manrope_600SemiBold", fontSize: 17, color: colors.ink },
        contentStyle: { backgroundColor: colors.cream },
      }}
    >
      <Stack.Screen
        name="index"
        options={{
          title: user?.restaurantName || "Orders",
          headerRight: () => (
            <View style={{ flexDirection: "row", alignItems: "center", marginRight: 8 }}>
              <TourTarget id="account">
                <Pressable onPress={() => router.push("/(waiter)/account")} accessibilityRole="button" style={{ minHeight: 44, paddingHorizontal: 10, justifyContent: "center" }}>
                  <Text style={{ color: colors.brand, fontWeight: "600", fontSize: 15 }}>Account</Text>
                </Pressable>
              </TourTarget>
              <MiraButton />
            </View>
          ),
        }}
      />
      <Stack.Screen name="account" options={{ title: "Account" }} />
    </Stack>
  );
}
