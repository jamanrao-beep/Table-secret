import React, { useEffect, useRef, useState } from "react";
import { AccessibilityInfo, Animated, Easing, Pressable, View } from "react-native";
import { Text } from "@/components/Typo";
import { colors } from "@/lib/theme";
import type { Trial } from "@/lib/plans";

// The free trial: 7 free days plus a 7-day welcome bonus, shown as one glowing "14 days". The number counts up,
// the card breathes, and tapping the bonus chip sends a burst of sparkles.
export default function TrialGlow({ trial, selected, onPress }: { trial: Trial; selected?: boolean; onPress?: () => void }) {
  const [n, setN] = useState(0);
  const [burstKey, setBurstKey] = useState(0);
  const glow = useRef(new Animated.Value(0)).current;
  const count = useRef(new Animated.Value(0)).current;
  const pop = useRef(new Animated.Value(1)).current;
  const spark = useRef(new Animated.Value(0)).current;

  // One slow pulse, then a rest, about every 3 seconds. Nothing moves if the phone asks for reduced motion.
  useEffect(() => {
    let loop: Animated.CompositeAnimation | null = null;
    let live = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .then((reduce) => {
        if (!live || reduce) return;
        loop = Animated.loop(
          Animated.sequence([
            Animated.timing(glow, { toValue: 1, duration: 1000, easing: Easing.inOut(Easing.quad), useNativeDriver: false }),
            Animated.timing(glow, { toValue: 0, duration: 1000, easing: Easing.inOut(Easing.quad), useNativeDriver: false }),
            Animated.delay(1000),
          ])
        );
        loop.start();
      })
      .catch(() => {});
    return () => {
      live = false;
      loop?.stop();
    };
  }, [glow]);

  useEffect(() => {
    count.setValue(0);
    const id = count.addListener(({ value }) => setN(Math.round(value)));
    Animated.timing(count, { toValue: trial.total, duration: 1400, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start();
    return () => count.removeListener(id);
  }, [count, trial.total]);

  function bonus() {
    setBurstKey((k) => k + 1);
    spark.setValue(0);
    Animated.parallel([
      Animated.sequence([
        Animated.spring(pop, { toValue: 1.3, friction: 3, tension: 200, useNativeDriver: true }),
        Animated.spring(pop, { toValue: 1, friction: 5, useNativeDriver: true }),
      ]),
      Animated.timing(spark, { toValue: 1, duration: 800, easing: Easing.out(Easing.quad), useNativeDriver: true }),
    ]).start();
  }

  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityState={{ selected: !!selected }}>
      <Animated.View
        style={{
          flexDirection: "row",
          alignItems: "center",
          gap: 14,
          padding: 16,
          borderRadius: 20,
          borderWidth: selected ? 3 : 2,
          borderColor: selected ? colors.brand : colors.brandLine,
          backgroundColor: colors.brandSoft,
          shadowColor: colors.brand,
          shadowOffset: { width: 0, height: 6 },
          shadowOpacity: glow.interpolate({ inputRange: [0, 1], outputRange: [0.18, 0.6] }),
          shadowRadius: glow.interpolate({ inputRange: [0, 1], outputRange: [8, 26] }),
          elevation: 6,
        }}
      >
        <Animated.View
          style={{
            backgroundColor: colors.brand,
            borderRadius: 16,
            minWidth: 84,
            paddingVertical: 12,
            alignItems: "center",
            shadowColor: colors.brand,
            shadowOpacity: glow.interpolate({ inputRange: [0, 1], outputRange: [0.35, 0.9] }),
            shadowRadius: glow.interpolate({ inputRange: [0, 1], outputRange: [6, 20] }),
            shadowOffset: { width: 0, height: 0 },
            transform: [{ scale: glow.interpolate({ inputRange: [0, 1], outputRange: [1, 1.05] }) }],
          }}
        >
          <Text style={{ color: "#fff", fontSize: 38, fontWeight: "900", lineHeight: 42 }}>{n}</Text>
          <Text style={{ color: "#fff", fontSize: 12, fontWeight: "800", letterSpacing: 1.4 }}>DAYS FREE</Text>
        </Animated.View>

        <View style={{ flex: 1, gap: 8 }}>
          <Text style={{ fontSize: 16, fontWeight: "800", color: colors.ink }}>Free {trial.total}-day trial</Text>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
            <View style={{ backgroundColor: "#fff", borderRadius: 999, borderWidth: 1, borderColor: colors.brandLine, paddingHorizontal: 10, paddingVertical: 5 }}>
              <Text style={{ color: colors.brandDark, fontWeight: "800", fontSize: 12 }}>{trial.base} days free</Text>
            </View>
            <Text style={{ color: colors.brand, fontWeight: "900" }}>+</Text>
            <Pressable onPress={bonus} accessibilityRole="button" accessibilityLabel="Welcome bonus" hitSlop={8}>
              <Animated.View style={{ backgroundColor: colors.brand, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 6, transform: [{ scale: pop }] }}>
                <Text style={{ color: "#fff", fontWeight: "900", fontSize: 12 }}>{trial.bonus} BONUS days 🎁</Text>
              </Animated.View>
              {burstKey > 0
                ? [0, 1, 2, 3, 4, 5].map((i) => {
                    const a = (i * 60 * Math.PI) / 180;
                    return (
                      <Animated.View
                        key={`${burstKey}-${i}`}
                        pointerEvents="none"
                        style={{
                          position: "absolute",
                          left: "50%",
                          top: "50%",
                          width: 8,
                          height: 8,
                          borderRadius: 4,
                          backgroundColor: "#ffd34d",
                          opacity: spark.interpolate({ inputRange: [0, 0.7, 1], outputRange: [1, 1, 0] }),
                          transform: [
                            { translateX: spark.interpolate({ inputRange: [0, 1], outputRange: [0, Math.cos(a) * 48] }) },
                            { translateY: spark.interpolate({ inputRange: [0, 1], outputRange: [0, Math.sin(a) * 30] }) },
                          ],
                        }}
                      />
                    );
                  })
                : null}
            </Pressable>
          </View>
          <Text style={{ color: colors.muted, fontSize: 12 }}>
            {burstKey > 0 ? "A welcome gift from us, no card and no catch." : "Everything unlocked. Nothing is charged today. Tap the bonus!"}
          </Text>
        </View>
        {selected ? (
          <View style={{ position: "absolute", top: 8, right: 10, width: 22, height: 22, borderRadius: 11, backgroundColor: colors.brand, alignItems: "center", justifyContent: "center" }}>
            <Text style={{ color: "#fff", fontWeight: "900", fontSize: 12 }}>✓</Text>
          </View>
        ) : null}
      </Animated.View>
    </Pressable>
  );
}
