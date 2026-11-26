import React, { useEffect, useRef, useState } from "react";
import { Animated, Pressable, View } from "react-native";
import { colors } from "@/lib/theme";
import type { FieldGuide } from "@/lib/field-guides";
import Robot from "./Robot";
import { Text } from "./Typo";

// Mira's note above a field: what to write, a real example and what to avoid.
export default function MiraTip({ guide }: { guide: FieldGuide }) {
  const a = useRef(new Animated.Value(0)).current;
  const [open, setOpen] = useState(false);
  // One short line first. The rest, and what to avoid, opens on request.
  const cut = guide.what.search(/[.!?]\s/);
  const first = cut > 0 ? guide.what.slice(0, cut + 1) : guide.what;
  const more = cut > 0 || !!guide.avoid;
  useEffect(() => {
    Animated.spring(a, { toValue: 1, friction: 8, tension: 90, useNativeDriver: true }).start();
  }, [a]);
  return (
    <Animated.View
      style={{
        flexDirection: "row",
        gap: 10,
        alignItems: "flex-start",
        backgroundColor: colors.brandSoft,
        borderWidth: 1,
        borderColor: colors.brandLine,
        borderRadius: 14,
        padding: 12,
        opacity: a,
        transform: [{ translateY: a.interpolate({ inputRange: [0, 1], outputRange: [-6, 0] }) }],
      }}
    >
      <Robot size={34} />
      <View style={{ flex: 1, gap: 6 }}>
        <Text style={{ fontSize: 14, color: colors.ink, lineHeight: 20 }}>{open ? guide.what : first}</Text>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6, alignItems: "center" }}>
          <Text style={{ fontSize: 12, fontWeight: "600", letterSpacing: 1.2, color: colors.brandDark }}>EXAMPLE</Text>
          <View style={{ backgroundColor: "#fff", borderRadius: 8, borderWidth: 1, borderColor: colors.brandLine, paddingHorizontal: 8, paddingVertical: 3 }}>
            <Text style={{ fontSize: 13, color: colors.ink }}>{guide.example}</Text>
          </View>
        </View>
        {open && guide.avoid ? <Text style={{ fontSize: 13, color: colors.muted, lineHeight: 18 }}>{guide.avoid}</Text> : null}
        {more ? (
          <Pressable onPress={() => setOpen((o) => !o)} accessibilityRole="button" style={{ minHeight: 32, justifyContent: "center" }}>
            <Text style={{ fontSize: 13, fontWeight: "600", color: colors.brand }}>{open ? "Show less" : "More detail"}</Text>
          </Pressable>
        ) : null}
      </View>
    </Animated.View>
  );
}
