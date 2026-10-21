import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { Animated, Modal, Pressable, View } from "react-native";
import { Text } from "@/components/Typo";
import { colors } from "./theme";

type Options = { title: string; text: string; confirmLabel?: string; cancelLabel?: string; destructive?: boolean };
type ConfirmFn = (o: Options) => Promise<boolean>;

const Ctx = createContext<ConfirmFn>(async () => false);

// A centred yes/no popup that works the same on Android, iPhone and the web preview.
export function ConfirmProvider({ children }: { children: React.ReactNode }) {
  const [opts, setOpts] = useState<Options | null>(null);
  const resolver = useRef<((v: boolean) => void) | null>(null);
  const v = useRef(new Animated.Value(0)).current;

  const confirm = useCallback<ConfirmFn>((o) => {
    return new Promise<boolean>((resolve) => {
      resolver.current = resolve;
      setOpts(o);
    });
  }, []);

  useEffect(() => {
    if (opts) {
      v.setValue(0);
      Animated.spring(v, { toValue: 1, friction: 7, tension: 90, useNativeDriver: true }).start();
    }
  }, [opts, v]);

  function close(result: boolean) {
    resolver.current?.(result);
    resolver.current = null;
    setOpts(null);
  }

  const value = useMemo(() => confirm, [confirm]);
  const accent = opts?.destructive ? colors.danger : colors.brand;

  return (
    <Ctx.Provider value={value}>
      {children}
      <Modal visible={!!opts} transparent animationType="fade" onRequestClose={() => close(false)}>
        <View style={{ flex: 1, backgroundColor: "rgba(20,10,5,0.55)", alignItems: "center", justifyContent: "center", padding: 28 }}>
          <Animated.View
            style={{
              width: "100%",
              maxWidth: 380,
              backgroundColor: "#fff",
              borderRadius: 24,
              padding: 22,
              gap: 12,
              opacity: v,
              transform: [{ scale: v.interpolate({ inputRange: [0, 1], outputRange: [0.88, 1] }) }],
            }}
          >
            <Text style={{ fontSize: 19, fontWeight: "800", color: colors.ink }}>{opts?.title}</Text>
            <Text style={{ fontSize: 15, color: colors.muted, lineHeight: 22 }}>{opts?.text}</Text>
            <View style={{ flexDirection: "row", gap: 10, marginTop: 6 }}>
              <Pressable
                onPress={() => close(false)}
                style={{ flex: 1, borderRadius: 14, borderWidth: 1, borderColor: colors.line, paddingVertical: 14, alignItems: "center" }}
              >
                <Text style={{ fontWeight: "700", color: colors.ink }}>{opts?.cancelLabel || "Cancel"}</Text>
              </Pressable>
              <Pressable
                onPress={() => close(true)}
                style={{ flex: 1, borderRadius: 14, backgroundColor: accent, paddingVertical: 14, alignItems: "center" }}
              >
                <Text style={{ fontWeight: "800", color: "#fff" }}>{opts?.confirmLabel || "Confirm"}</Text>
              </Pressable>
            </View>
          </Animated.View>
        </View>
      </Modal>
    </Ctx.Provider>
  );
}

export function useConfirm() {
  return useContext(Ctx);
}
