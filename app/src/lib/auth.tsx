import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import * as Store from "./storage";
import { api, ApiError, setAuthToken, setUnauthorizedHandler } from "./api";
import { unregisterPush } from "./push";

export type Role = "super_admin" | "admin" | "waiter";

export type SessionUser = {
  userId: string;
  email: string;
  displayName: string;
  role: Role;
  restaurantId?: string;
  restaurantName?: string;
  mustChangePassword: boolean;
};

type AuthState = {
  user: SessionUser | null;
  loading: boolean;
  login: (usernameOrId: string, password: string, restaurant?: string) => Promise<void>;
  startGuest: (email: string, code: string, name: string, phone: string) => Promise<void>;
  notice: string;
  clearNotice: () => void;
  logout: () => Promise<void>;
  reload: () => Promise<void>;
  applyToken: (token: string) => Promise<void>;
};

const TOKEN_KEY = "ts_session_token";
const Ctx = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<SessionUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState("");

  // An admin removing, suspending or changing an account ends that person's session. Tell them why.
  const explain = useCallback((e: unknown) => {
    if (e instanceof ApiError && e.status === 401 && ["removed", "suspended", "revoked", "expired"].includes(e.code)) setNotice(e.message);
  }, []);

  const clear = useCallback(async () => {
    setAuthToken("");
    setUser(null);
    try {
      await Store.deleteItem(TOKEN_KEY);
    } catch {}
  }, []);

  const reload = useCallback(async () => {
    const d = await api<{ user: SessionUser }>("/api/auth/me", { noAuthRedirect: true });
    setUser(d.user);
  }, []);

  useEffect(() => {
    setUnauthorizedHandler((e) => {
      explain(e);
      clear();
    });
    return () => setUnauthorizedHandler(null);
  }, [clear, explain]);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const token = await Store.getItem(TOKEN_KEY);
        if (token) {
          setAuthToken(token);
          try {
            await reload();
          } catch (e) {
            // Only drop the session when the server says it is no longer valid.
            if (e instanceof ApiError && e.status === 401) {
              explain(e);
              await clear();
            }
          }
        }
      } finally {
        if (alive) setLoading(false);
      }
    })();
    return () => {
      alive = false;
    };
  }, [reload, clear, explain]);

  const applyToken = useCallback(
    async (token: string) => {
      setAuthToken(token);
      await Store.setItem(TOKEN_KEY, token);
      await reload();
    },
    [reload]
  );

  const login = useCallback(
    async (usernameOrId: string, password: string, restaurant = "") => {
      const d = await api<{ token?: string }>("/api/auth/login", {
        method: "POST",
        body: { restaurant: restaurant.trim().toLowerCase(), username: usernameOrId.trim(), password },
        noAuthRedirect: true,
      });
      if (!d.token) throw new ApiError("The server did not return a session. Please try again.", 500);
      await applyToken(d.token);
    },
    [applyToken]
  );

  const startGuest = useCallback(async (email: string, code: string, name: string, phone: string) => {
    const d = await api<{ token?: string }>("/api/guest", {
      method: "POST",
      body: { email: email.trim().toLowerCase(), code, name: name.trim(), phone: phone.trim() },
      noAuthRedirect: true,
    });
    if (!d.token) throw new ApiError("Could not start a guest session. Please try again.", 500);
    await applyToken(d.token);
  }, [applyToken]);

  const logout = useCallback(async () => {
    await unregisterPush();
    await clear();
  }, [clear]);

  const value = useMemo(
    () => ({ user, loading, login, startGuest, logout, reload, applyToken, notice, clearNotice: () => setNotice("") }),
    [user, loading, login, startGuest, logout, reload, applyToken, notice]
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAuth() {
  const v = useContext(Ctx);
  if (!v) throw new Error("useAuth must be used inside AuthProvider");
  return v;
}
