import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { AppState } from "react-native";
import Constants from "expo-constants";
import * as Store from "./storage";
import { api } from "./api";
import { useAuth } from "./auth";
import type { PlanKey } from "./plans";

// Mirrors lib/app-controls.ts on the website. The Super Admin edits these there.
export type ManagerFeatures = {
  menuEditing: boolean;
  waiterManagement: boolean;
  sales: boolean;
  reviews: boolean;
  dishPerformance: boolean;
  dishInsights: boolean;
  restaurantSettings: boolean;
  qrCode: boolean;
};

export type RestaurantControls = {
  appEnabled: boolean;
  pushEnabled: boolean;
  manager: ManagerFeatures;
  waiter: { cancelOrders: boolean; orderHistory: boolean };
};

export type GlobalControls = {
  maintenance: { on: boolean; message: string };
  announcement: { on: boolean; title: string; text: string; id: string };
  minVersion: string;
};

export type Subscription = {
  status: "trial" | "active" | "expired" | "none";
  plan: PlanKey | "";
  endsAt: string | null;
  msLeft: number;
  requestedPlan: PlanKey | "";
};

// What a guest sandbox is allowed to do comes from the server, which also enforces it.
export type GuestLimits = { dishes: number; waiters: number };

const allOn: RestaurantControls = {
  appEnabled: true,
  pushEnabled: true,
  manager: {
    menuEditing: true,
    waiterManagement: true,
    sales: true,
    reviews: true,
    dishPerformance: true,
    dishInsights: true,
    restaurantSettings: true,
    qrCode: true,
  },
  waiter: { cancelOrders: true, orderHistory: true },
};

type ConfigState = {
  loaded: boolean;
  global: GlobalControls | null;
  restaurant: RestaurantControls;
  guest: boolean;
  guestLimits: GuestLimits | null;
  contactEmail: string | null;
  subscription: Subscription | null;
  fetchedAt: number;
  trialLeftMs: number | null; // time left in a free trial, counting down on screen
  guestLeftMs: number | null; // time left in a guest week
  locked: boolean; // the free trial or plan has ended
  maintenance: string | null;
  disabled: boolean;
  updateRequired: boolean;
  announcement: GlobalControls["announcement"] | null;
  dismissAnnouncement: () => void;
  refresh: () => Promise<void>;
};

const Ctx = createContext<ConfigState | null>(null);
const SEEN_KEY = "ts_seen_announcement";

function olderThan(version: string, min: string) {
  const a = version.split(".").map((n) => parseInt(n, 10) || 0);
  const b = min.split(".").map((n) => parseInt(n, 10) || 0);
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    if ((a[i] || 0) !== (b[i] || 0)) return (a[i] || 0) < (b[i] || 0);
  }
  return false;
}

export function ConfigProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const [global, setGlobal] = useState<GlobalControls | null>(null);
  const [restaurant, setRestaurant] = useState<RestaurantControls>(allOn);
  const [guest, setGuest] = useState(false);
  const [guestLimits, setGuestLimits] = useState<GuestLimits | null>(null);
  const [contactEmail, setContactEmail] = useState<string | null>(null);
  const [guestEnds, setGuestEnds] = useState<string | null>(null);
  const [subscription, setSubscription] = useState<Subscription | null>(null);
  const [fetchedAt, setFetchedAt] = useState(0);
  const [now, setNow] = useState(Date.now());
  const [loaded, setLoaded] = useState(false);
  const [seen, setSeen] = useState<string>("");

  const refresh = useCallback(async () => {
    if (!user) return;
    try {
      const d = await api<{
        global: GlobalControls;
        restaurant: RestaurantControls | null;
        guest: boolean;
        guestExpiresAt?: string | null;
        guestLimits?: GuestLimits | null;
        contactEmail?: string | null;
        subscription: Subscription | null;
      }>("/api/app-config");
      setGlobal(d.global);
      setRestaurant(d.restaurant || allOn);
      setGuest(!!d.guest);
      setGuestLimits(d.guestLimits || null);
      setContactEmail(d.contactEmail || null);
      setGuestEnds(d.guestExpiresAt || null);
      setSubscription(d.subscription);
      setFetchedAt(Date.now());
    } catch {
      // Keep the last known settings if the server cannot be reached.
    } finally {
      setLoaded(true);
    }
  }, [user]);

  useEffect(() => {
    Store.getItem(SEEN_KEY)
      .then((v) => setSeen(v || ""))
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!user) {
      setLoaded(false);
      return;
    }
    refresh();
    const timer = setInterval(refresh, 60000);
    const tick = setInterval(() => setNow(Date.now()), 30000);
    const sub = AppState.addEventListener("change", (s) => s === "active" && refresh());
    return () => {
      clearInterval(timer);
      clearInterval(tick);
      sub.remove();
    };
  }, [user, refresh]);

  const dismissAnnouncement = useCallback(() => {
    const id = global?.announcement.id || "";
    setSeen(id);
    Store.setItem(SEEN_KEY, id).catch(() => {});
  }, [global]);

  const version = Constants.expoConfig?.version || "0.0.0";
  const value = useMemo<ConfigState>(() => {
    const live = subscription && subscription.endsAt ? new Date(subscription.endsAt).getTime() - now : null;
    const trialLeftMs = subscription?.status === "trial" && live !== null ? Math.max(0, live) : null;
    const locked = !!subscription && subscription.status !== "none" && (subscription.status === "expired" || (live !== null && live <= 0));
    return {
      loaded,
      global,
      restaurant,
      guest,
      guestLimits,
      contactEmail,
      subscription,
      fetchedAt,
      trialLeftMs,
      guestLeftMs: guest && guestEnds ? Math.max(0, new Date(guestEnds).getTime() - now) : null,
      locked,
      maintenance: global?.maintenance.on ? global.maintenance.message || "Table Secret is being updated. Please try again shortly." : null,
      disabled: !restaurant.appEnabled,
      updateRequired: !!global?.minVersion && olderThan(version, global.minVersion),
      announcement:
        global?.announcement.on && global.announcement.id && global.announcement.id !== seen ? global.announcement : null,
      dismissAnnouncement,
      refresh,
    };
  }, [loaded, global, restaurant, guest, guestLimits, contactEmail, guestEnds, subscription, fetchedAt, now, seen, version, dismissAnnouncement, refresh]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAppConfig() {
  const v = useContext(Ctx);
  if (!v) throw new Error("useAppConfig must be used inside ConfigProvider");
  return v;
}
