import React from "react";
import { Stack } from "expo-router";
import { MenuProvider } from "@/lib/menu-store";
import { colors } from "@/lib/theme";
import { DrawerProvider } from "@/components/Drawer";
import { MiraButton } from "@/components/Guide";

export default function ManagerLayout() {
  return (
    <MenuProvider>
      <DrawerProvider>
        <Stack
          screenOptions={{
            headerStyle: { backgroundColor: "#fff" },
        headerShadowVisible: false,
        headerTintColor: colors.ink,
            headerTitleStyle: { fontFamily: "Manrope_600SemiBold", fontSize: 17, color: colors.ink },
            contentStyle: { backgroundColor: colors.cream },
            headerRight: () => <MiraButton />,
          }}
        >
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          <Stack.Screen name="sales" options={{ title: "Monthly sales" }} />
          <Stack.Screen name="reviews" options={{ title: "Customer reviews" }} />
          <Stack.Screen name="performance" options={{ title: "Dish performance" }} />
          <Stack.Screen name="insights" options={{ title: "Daily insights" }} />
          <Stack.Screen name="settings" options={{ title: "Restaurant details" }} />
          <Stack.Screen name="qr" options={{ title: "QR & customer link" }} />
          <Stack.Screen name="managers" options={{ title: "Add a manager" }} />
          <Stack.Screen name="account" options={{ title: "Account" }} />
        </Stack>
      </DrawerProvider>
    </MenuProvider>
  );
}
