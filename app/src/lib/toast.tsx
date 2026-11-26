import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { Animated, Easing, View } from "react-native";
import { Text } from "@/components/Typo";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { colors } from "./theme";

type Kind = "success" | "error" | "info";
type ToastApi = { show: (message: string, kind?: Kind) => void };

const Ctx = createContext<ToastApi>({ show: () => {} });

// A small banner that slides in from the top and leaves by itself.
export function ToastProvider({ children }: { children: React.ReactNode }) {
  const insets = useSafeAreaInsets();
  const [toast, setToast] = useState<{ id: number; message: string; kind: Kind } | null>(null);
  const v = useRef(new Animated.Value(0)).current;
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const show = useCallback((message: string, kind: Kind = "info") => {
    setToast({ id: Date.now(), message, kind });
  }, []);

  useEffect(() => {
    if (!toast) return;
    if (timer.current) clearTimeout(timer.current);
    v.setValue(0);
    Animated.timing(v, { toValue: 1, duration: 260, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
    timer.current = setTimeout(() => {
      Animated.timing(v, { toValue: 0, duration: 220, useNativeDriver: true }).start(() => setToast(null));
    }, 2600);
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, [toast, v]);

  const api = useMemo(() => ({ show }), [show]);
  const bg = toast?.kind === "success" ? colors.success : toast?.kind === "error" ? colors.danger : colors.dark;

  return (
    <Ctx.Provider value={api}>
      {children}
      {toast ? (
        <Animated.View
          pointerEvents="none"
          style={{
            position: "absolute",
            top: insets.top + 8,
            left: 16,
            right: 16,
            opacity: v,
            transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [-30, 0] }) }],
          }}
        >
          <View style={{ backgroundColor: bg, borderRadius: 14, paddingVertical: 12, paddingHorizontal: 16 }}>
            <Text style={{ color: "#fff", fontWeight: "700", fontSize: 14 }}>
              {toast.kind === "success" ? "✓  " : toast.kind === "error" ? "!  " : ""}
              {toast.message}
            </Text>
          </View>
        </Animated.View>
      ) : null}
    </Ctx.Provider>
  );
}

export function useToast() {
  return useContext(Ctx);
}
