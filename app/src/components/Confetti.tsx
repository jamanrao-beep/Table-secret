import React, { useEffect, useMemo, useRef } from "react";
import { Animated, Easing, useWindowDimensions, View } from "react-native";

const palette = ["#df4d03", "#ffb88a", "#fde4d2", "#ffd34d", "#2fbf71", "#ffffff"];

// A short burst of falling pieces for happy moments (request sent, guest week started).
export default function Confetti({ play, count = 36 }: { play: boolean; count?: number }) {
  const { width, height } = useWindowDimensions();
  const progress = useRef(new Animated.Value(0)).current;
  const pieces = useMemo(
    () =>
      Array.from({ length: count }, (_, i) => ({
        x: Math.random() * width,
        drift: (Math.random() - 0.5) * 140,
        delay: Math.random() * 0.25,
        size: 7 + Math.random() * 7,
        spin: (Math.random() > 0.5 ? 1 : -1) * (180 + Math.random() * 360),
        color: palette[i % palette.length],
        round: Math.random() > 0.55,
      })),
    [count, width]
  );

  useEffect(() => {
    if (!play) return;
    progress.setValue(0);
    Animated.timing(progress, { toValue: 1, duration: 2600, easing: Easing.out(Easing.quad), useNativeDriver: true }).start();
  }, [play, progress]);

  if (!play) return null;
  return (
    <View pointerEvents="none" style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0, zIndex: 50 }}>
      {pieces.map((p, i) => (
        <Animated.View
          key={i}
          style={{
            position: "absolute",
            left: p.x,
            top: -20,
            width: p.size,
            height: p.round ? p.size : p.size * 1.6,
            borderRadius: p.round ? p.size : 2,
            backgroundColor: p.color,
            opacity: progress.interpolate({ inputRange: [0, p.delay, 0.8, 1], outputRange: [0, 1, 1, 0] }),
            transform: [
              { translateY: progress.interpolate({ inputRange: [0, 1], outputRange: [0, height * (0.75 + p.delay)] }) },
              { translateX: progress.interpolate({ inputRange: [0, 1], outputRange: [0, p.drift] }) },
              { rotate: progress.interpolate({ inputRange: [0, 1], outputRange: ["0deg", `${p.spin}deg`] }) },
            ],
          }}
        />
      ))}
    </View>
  );
}
