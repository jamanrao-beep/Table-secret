import React, { useEffect, useRef } from "react";
import { Animated, Easing, Modal, Pressable, View, ViewStyle, StyleProp } from "react-native";
import { Text } from "@/components/Typo";
import { colors } from "@/lib/theme";

// Fades and lifts its children in when they appear. `index` staggers a list.
export function FadeIn({
  children,
  index = 0,
  style,
}: {
  children: React.ReactNode;
  index?: number;
  style?: StyleProp<ViewStyle>;
}) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(v, {
      toValue: 1,
      duration: 320,
      delay: Math.min(index, 8) * 45,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }, [v, index]);
  return (
    <Animated.View
      style={[
        style,
        {
          opacity: v,
          transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [14, 0] }) }],
        },
      ]}
    >
      {children}
    </Animated.View>
  );
}

// A soft pulsing glow, used to draw the eye to brand-new orders.
export function Pulse({ active, children, style }: { active: boolean; children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!active) {
      v.setValue(0);
      return;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(v, { toValue: 1, duration: 900, easing: Easing.inOut(Easing.quad), useNativeDriver: false }),
        Animated.timing(v, { toValue: 0, duration: 900, easing: Easing.inOut(Easing.quad), useNativeDriver: false }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [active, v]);
  return (
    <Animated.View
      style={[
        style,
        active
          ? {
              borderWidth: 2,
              borderRadius: 18,
              borderColor: v.interpolate({ inputRange: [0, 1], outputRange: ["rgba(223,77,3,0.15)", "rgba(223,77,3,0.9)"] }),
            }
          : null,
      ]}
    >
      {children}
    </Animated.View>
  );
}

// A centred popup that scales in. Used for announcements and status messages.
export function Popup({
  visible,
  onClose,
  title,
  text,
  icon,
  actionLabel = "Got it",
  tone = "brand",
  secondaryLabel,
  onSecondary,
}: {
  visible: boolean;
  onClose: () => void;
  title: string;
  text: string;
  icon?: string;
  actionLabel?: string;
  tone?: "brand" | "success" | "danger";
  secondaryLabel?: string;
  onSecondary?: () => void;
}) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (visible) {
      v.setValue(0);
      Animated.spring(v, { toValue: 1, friction: 7, tension: 90, useNativeDriver: true }).start();
    }
  }, [visible, v]);
  const accent = tone === "success" ? colors.success : tone === "danger" ? colors.danger : colors.brand;
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: "rgba(20,10,5,0.55)", alignItems: "center", justifyContent: "center", padding: 28 }}>
        <Animated.View
          style={{
            width: "100%",
            maxWidth: 380,
            backgroundColor: "#fff",
            borderRadius: 24,
            padding: 24,
            alignItems: "center",
            gap: 12,
            opacity: v,
            transform: [{ scale: v.interpolate({ inputRange: [0, 1], outputRange: [0.85, 1] }) }],
          }}
        >
          {icon ? (
            <View
              style={{
                width: 64,
                height: 64,
                borderRadius: 32,
                backgroundColor: accent + "22",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Text style={{ fontSize: 30 }}>{icon}</Text>
            </View>
          ) : null}
          <Text style={{ fontSize: 20, fontWeight: "800", color: colors.ink, textAlign: "center" }}>{title}</Text>
          <Text style={{ fontSize: 15, color: colors.muted, textAlign: "center", lineHeight: 22 }}>{text}</Text>
          <Pressable
            onPress={onClose}
            style={({ pressed }) => ({
              marginTop: 6,
              backgroundColor: accent,
              borderRadius: 14,
              paddingVertical: 14,
              paddingHorizontal: 28,
              alignSelf: "stretch",
              alignItems: "center",
              opacity: pressed ? 0.85 : 1,
            })}
          >
            <Text style={{ color: "#fff", fontWeight: "800", fontSize: 15 }}>{actionLabel}</Text>
          </Pressable>
          {secondaryLabel ? (
            <Pressable onPress={onSecondary} hitSlop={8} style={{ paddingVertical: 6 }}>
              <Text style={{ color: colors.muted, fontWeight: "700" }}>{secondaryLabel}</Text>
            </Pressable>
          ) : null}
        </Animated.View>
      </View>
    </Modal>
  );
}
