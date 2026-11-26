import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { Animated, Easing, Pressable, ScrollView, useWindowDimensions, View } from "react-native";
import { Text } from "@/components/Typo";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAuth } from "@/lib/auth";
import { useAppConfig, type ManagerFeatures } from "@/lib/app-config";
import { useConfirm } from "@/lib/confirm";
import { useUpsell } from "@/lib/upsell";
import { managerSteps } from "@/lib/tour-steps";
import { timeLeft } from "@/lib/plans";
import { colors } from "@/lib/theme";
import { TourTarget, useTour } from "./Tour";
import { useMira } from "./Guide";
import Robot from "./Robot";

type DrawerApi = { open: () => void; close: () => void };
const Ctx = createContext<DrawerApi>({ open: () => {}, close: () => {} });

type Item = {
  label: string;
  hint: string;
  icon: keyof typeof Ionicons.glyphMap;
  path?: string;
  feature?: keyof ManagerFeatures;
  lockedForGuest?: boolean;
  action?: "tour" | "ask" | "signout";
};

export function DrawerProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { user, logout } = useAuth();
  const { guest, guestLimits, restaurant, subscription, trialLeftMs } = useAppConfig();
  const confirm = useConfirm();
  const upsell = useUpsell();
  const tour = useTour();
  const mira = useMira();
  const [visible, setVisible] = useState(false);
  const x = useRef(new Animated.Value(0)).current;
  const panel = Math.min(320, Math.round(width * 0.82));

  const open = useCallback(() => {
    setVisible(true);
    x.setValue(0);
    Animated.timing(x, { toValue: 1, duration: 240, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
  }, [x]);
  const close = useCallback(() => {
    Animated.timing(x, { toValue: 0, duration: 180, useNativeDriver: true }).start(() => setVisible(false));
  }, [x]);
  const api = useMemo(() => ({ open, close }), [open, close]);

  useEffect(() => {
    const a = tour.registerAction("openDrawer", open);
    const b = tour.registerAction("closeDrawer", () => setVisible(false));
    return () => {
      a();
      b();
    };
  }, [tour, open]);

  useEffect(() => {
    if (!user) setVisible(false);
  }, [user]);

  const items: Item[] = [
    { label: "Restaurant details", hint: "Name, tagline, ordering on or off", icon: "settings-outline", path: "/(manager)/settings", feature: "restaurantSettings" },
    { label: "QR & customer link", hint: "Table QR code and menu link", icon: "qr-code-outline", path: "/(manager)/qr" },
    { label: "Add a manager", hint: "Ask for another manager. Super Admin approves", icon: "person-add-outline", path: "/(manager)/managers" },
    {
      label: "Plans & billing",
      hint: guest
        ? "Register to choose a plan"
        : subscription?.status === "trial" && trialLeftMs !== null
        ? `Free trial · ${timeLeft(trialLeftMs)} left`
        : subscription?.status === "active"
        ? "Your plan is active"
        : "Choose a plan",
      icon: "diamond-outline",
      path: "/plans",
      lockedForGuest: true,
    },
    { label: "Ask Mira", hint: "Questions about the app, answered instantly", icon: "chatbubble-ellipses-outline", action: "ask" },
    { label: "Take the tour", hint: "Let Mira show you around again", icon: "sparkles-outline", action: "tour" },
    { label: "Account", hint: "Password and sign out", icon: "person-circle-outline", path: "/(manager)/account" },
  ];

  async function press(it: Item) {
    if (it.lockedForGuest && guest) {
      close();
      upsell("Plans & billing", "Plans are for registered restaurants. Register yours to get a free trial and then choose a plan.");
      return;
    }
    close();
    if (it.action === "ask") {
      setTimeout(() => mira.openChat(), 250);
      return;
    }
    if (it.action === "tour") {
      setTimeout(() => tour.start("install-v2", managerSteps({ guest, trial: subscription?.status === "trial", maxDishes: guestLimits?.dishes })), 300);
      return;
    }
    if (it.path) setTimeout(() => router.push(it.path as any), 200);
  }

  async function signOut() {
    close();
    const ok = await confirm({
      title: "Sign out?",
      text: guest ? "Your guest sandbox will be removed after 24 hours." : "You will need to sign in again to see orders.",
      confirmLabel: "Sign out",
      destructive: true,
    });
    if (ok) logout();
  }

  const visibleItems = items.filter((it) => !it.feature || restaurant.manager[it.feature]);

  return (
    <Ctx.Provider value={api}>
      {children}
      {visible ? (
        <View style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0 }} pointerEvents="box-none">
          <Animated.View style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0, backgroundColor: "rgba(20,10,5,0.5)", opacity: x }}>
            <Pressable style={{ flex: 1 }} onPress={close} accessibilityLabel="Close menu" />
          </Animated.View>
          <Animated.View
            style={{
              position: "absolute",
              top: 0,
              bottom: 0,
              left: 0,
              width: panel,
              backgroundColor: colors.cream,
              paddingTop: insets.top + 10,
              paddingBottom: insets.bottom + 10,
              transform: [{ translateX: x.interpolate({ inputRange: [0, 1], outputRange: [-panel, 0] }) }],
            }}
          >
            <View style={{ flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 16, paddingBottom: 12 }}>
              <Robot size={54} />
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 17, fontWeight: "800", color: colors.ink }} numberOfLines={1}>
                  {user?.restaurantName || "Table Secret"}
                </Text>
                <Text style={{ fontSize: 12, color: colors.muted }} numberOfLines={1}>
                  {guest ? "Guest sandbox" : user?.email}
                </Text>
              </View>
            </View>
            <ScrollView contentContainerStyle={{ paddingBottom: 12 }}>
              {visibleItems.map((it) => (
                <Pressable
                  key={it.label}
                  onPress={() => press(it)}
                  style={({ pressed }) => ({
                    flexDirection: "row",
                    alignItems: "center",
                    gap: 14,
                    paddingVertical: 14,
                    paddingHorizontal: 18,
                    backgroundColor: pressed ? colors.brandSoft : "transparent",
                  })}
                >
                  <Ionicons name={it.icon} size={24} color={colors.brand} />
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontSize: 16, fontWeight: "700", color: colors.ink }}>{it.label}</Text>
                    <Text style={{ fontSize: 12, color: colors.muted }}>{it.hint}</Text>
                  </View>
                  {it.lockedForGuest && guest ? <Ionicons name="lock-closed" size={16} color={colors.muted} /> : null}
                </Pressable>
              ))}
            </ScrollView>
            <Pressable onPress={signOut} style={{ flexDirection: "row", alignItems: "center", gap: 14, padding: 18, borderTopWidth: 1, borderTopColor: colors.line }}>
              <Ionicons name="log-out-outline" size={24} color={colors.danger} />
              <Text style={{ fontSize: 16, fontWeight: "700", color: colors.danger }}>Sign out</Text>
            </Pressable>
          </Animated.View>
        </View>
      ) : null}
    </Ctx.Provider>
  );
}

export function useDrawer() {
  return useContext(Ctx);
}

export function HamburgerButton() {
  const { open } = useDrawer();
  return (
    <TourTarget id="hamburger">
      <Pressable onPress={open} accessibilityRole="button" accessibilityLabel="Open menu" hitSlop={6} style={{ marginLeft: 8, width: 44, height: 44, alignItems: "center", justifyContent: "center" }}>
        <Ionicons name="menu" size={28} color={colors.ink} />
      </Pressable>
    </TourTarget>
  );
}
