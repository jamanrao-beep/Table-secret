import React, { createContext, useCallback, useContext, useMemo, useState } from "react";
import { Popup } from "@/components/motion";
import { useRouter } from "expo-router";

type UpsellFn = (feature: string, reason?: string) => void;
const Ctx = createContext<UpsellFn>(() => {});

// Shown when someone taps a locked button in guest mode.
export function UpsellProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [state, setState] = useState<{ feature: string; reason?: string } | null>(null);
  const show = useCallback<UpsellFn>((feature, reason) => setState({ feature, reason }), []);
  const value = useMemo(() => show, [show]);
  return (
    <Ctx.Provider value={value}>
      {children}
      <Popup
        visible={!!state}
        icon="🔒"
        title={`${state?.feature || "This"} is locked`}
        text={
          state?.reason ||
          "You are exploring as a guest. Register your restaurant to unlock this and everything else, with a free trial."
        }
        actionLabel="Register my restaurant"
        onClose={() => {
          setState(null);
          router.push("/join");
        }}
        secondaryLabel="Not now"
        onSecondary={() => setState(null)}
      />
    </Ctx.Provider>
  );
}

export function useUpsell() {
  return useContext(Ctx);
}
