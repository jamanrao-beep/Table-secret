import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { api } from "./api";
import { useAuth } from "./auth";

export type Dish = {
  id: string;
  name: string;
  description: string;
  price: number;
  category: string;
  veg: boolean;
  available: boolean;
  secret: boolean;
  allergens: string;
  spice: "mild" | "medium" | "hot";
  taste: "savoury" | "sweet" | "refreshing";
  image?: string;
};

export type Menu = {
  active: boolean;
  name: string;
  tagline: string;
  note: string;
  dishes: Dish[];
};

type MenuState = {
  restaurantId: string;
  menu: Menu | null;
  revision: number;
  dirty: boolean;
  busy: boolean;
  error: string;
  bestSellerId: string | null;
  topRatedId: string | null;
  reload: () => Promise<void>;
  update: (m: Menu) => void;
  save: () => Promise<boolean>;
};

const Ctx = createContext<MenuState | null>(null);

export function MenuProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const restaurantId = user?.restaurantId || "";
  const [menu, setMenu] = useState<Menu | null>(null);
  const [revision, setRevision] = useState(0);
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [bestSellerId, setBest] = useState<string | null>(null);
  const [topRatedId, setTop] = useState<string | null>(null);

  const reload = useCallback(async () => {
    if (!restaurantId) return;
    setError("");
    try {
      const d = await api<{ menu: Menu; revision: number }>(
        `/api/menu?restaurant=${encodeURIComponent(restaurantId)}&admin=1`
      );
      setMenu(d.menu);
      setRevision(d.revision);
      setDirty(false);
      api<any>(`/api/dish-performance?restaurant=${encodeURIComponent(restaurantId)}&period=this_month`)
        .then((r) => {
          setBest(r?.summary?.bestSeller?.winners?.[0]?.id || null);
          setTop(r?.summary?.highestRated?.winners?.[0]?.id || null);
        })
        .catch(() => {});
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn’t load the menu");
    }
  }, [restaurantId]);

  useEffect(() => {
    setMenu(null);
    reload();
  }, [reload]);

  const update = useCallback((m: Menu) => {
    setMenu(m);
    setDirty(true);
  }, []);

  const save = useCallback(async () => {
    if (!menu) return false;
    setBusy(true);
    setError("");
    try {
      const d = await api<{ menu: Menu; revision: number }>("/api/menu", {
        method: "PUT",
        body: { id: restaurantId, menu, revision },
      });
      setRevision(d.revision);
      setMenu(d.menu);
      setDirty(false);
      return true;
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn’t save");
      return false;
    } finally {
      setBusy(false);
    }
  }, [menu, restaurantId, revision]);

  const value = useMemo(
    () => ({ restaurantId, menu, revision, dirty, busy, error, bestSellerId, topRatedId, reload, update, save }),
    [restaurantId, menu, revision, dirty, busy, error, bestSellerId, topRatedId, reload, update, save]
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useMenu() {
  const v = useContext(Ctx);
  if (!v) throw new Error("useMenu must be used inside MenuProvider");
  return v;
}
