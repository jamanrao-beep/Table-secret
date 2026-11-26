import React, { useEffect, useRef, useState } from "react";
import { AccessibilityInfo, Animated, Easing } from "react-native";
import Svg, { Circle, Defs, Ellipse, G, LinearGradient, Path, RadialGradient, Rect, Stop } from "react-native-svg";

// Mira, the friendly guide: a cream robot with a dark screen face, glowing orange eyes, orange ear-cups and a little
// star on her chest. Small sizes show just her head (drawn in code); big ones show her full artwork, waving hello.
// She breathes slowly, blinks now and then, and waves while she talks. Motion stops if the phone asks for reduced motion.
export default function Robot({ size = 84, talking = false, body }: { size?: number; talking?: boolean; body?: boolean }) {
  const full = body ?? size >= 80;
  const breathe = useRef(new Animated.Value(0)).current;
  const [blink, setBlink] = useState(false);
  const sway = useRef(new Animated.Value(0)).current;
  const calm = useRef(false);

  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled().then((v) => (calm.current = v)).catch(() => {});
    const a = Animated.loop(
      Animated.sequence([
        Animated.timing(breathe, { toValue: 1, duration: 2200, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        Animated.timing(breathe, { toValue: 0, duration: 2200, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      ])
    );
    a.start();
    const b = setInterval(() => {
      if (calm.current) return;
      setBlink(true);
      setTimeout(() => setBlink(false), 140);
    }, 3800);
    return () => {
      a.stop();
      clearInterval(b);
    };
  }, [breathe]);

  useEffect(() => {
    if (!talking || !full) {
      sway.setValue(0);
      return;
    }
    const l = Animated.loop(
      Animated.sequence([
        Animated.timing(sway, { toValue: 1, duration: 380, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        Animated.timing(sway, { toValue: 0, duration: 380, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      ])
    );
    l.start();
    return () => l.stop();
  }, [talking, full, sway]);

  const ry = blink ? 1.5 : 12;
  const h = full ? size * 1.15 : size * 0.86;

  const head = (
    <G>
      {/* ear cups */}
      {[14, 106].map((x) => (
        <G key={x}>
          <Circle cx={x} cy="50" r="14" fill="#FF7A2B" />
          <Circle cx={x} cy="50" r="9.5" fill="#FFF1DE" />
          <Circle cx={x} cy="50" r="5.5" fill="#FF7A2B" />
        </G>
      ))}
      {/* shell */}
      <Rect x="14" y="6" width="92" height="86" rx="32" fill="url(#shell)" stroke="#FFC48A" strokeWidth="1.5" />
      <Path d="M30 14 Q60 6 92 16" stroke="#FFB56B" strokeWidth="3" strokeLinecap="round" fill="none" opacity={0.8} />
      {/* screen */}
      <Rect x="24" y="19" width="72" height="60" rx="24" fill="url(#screen)" />
      <Ellipse cx="46" cy="30" rx="16" ry="6" fill="#fff" opacity={0.13} transform="rotate(-18 46 30)" />
      {/* glowing eyes */}
      {[45, 75].map((x) => (
        <G key={x}>
          <Ellipse cx={x} cy="48" rx="13" ry={blink ? 3 : 17} fill="#FF8A3D" opacity={0.28} />
          <Ellipse cx={x} cy="48" rx="9.5" ry={ry} fill="url(#eye)" />
          {!blink ? <Ellipse cx={x - 2.5} cy="42.5" rx="3.2" ry="4.4" fill="#fff" opacity={0.92} /> : null}
        </G>
      ))}
      <Path d="M52 64 Q60 70.5 68 64" stroke="#FFD2A0" strokeWidth="2.6" strokeLinecap="round" fill="none" />
    </G>
  );

  return (
    <Animated.View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{
        width: size,
        height: h,
        transform: [{ scale: breathe.interpolate({ inputRange: [0, 1], outputRange: [1, 1.03] }) }],
      }}
    >
      {full ? (
        <Animated.Image
          source={require("../../assets/mira.png")}
          resizeMode="contain"
          style={{ width: size, height: h, transform: [{ rotate: sway.interpolate({ inputRange: [0, 1], outputRange: ["-4deg", "4deg"] }) }] }}
        />
      ) : null}
      <Svg width={full ? 0 : size} height={full ? 0 : h} viewBox="0 0 120 100">
        <Defs>
          <LinearGradient id="shell" x1="0.2" y1="0" x2="0.8" y2="1">
            <Stop offset="0" stopColor="#FFF8EC" />
            <Stop offset="1" stopColor="#FFE0BE" />
          </LinearGradient>
          <LinearGradient id="screen" x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor="#3A2218" />
            <Stop offset="1" stopColor="#120A07" />
          </LinearGradient>
          <RadialGradient id="eye" cx="0.5" cy="0.5" r="0.55">
            <Stop offset="0" stopColor="#FFF6CF" />
            <Stop offset="0.55" stopColor="#FFB347" />
            <Stop offset="1" stopColor="#FF6A1F" />
          </RadialGradient>
          <LinearGradient id="torso" x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor="#FFF8EC" />
            <Stop offset="1" stopColor="#FFD9B2" />
          </LinearGradient>
        </Defs>

        {full ? null : (
          head
        )}
      </Svg>
    </Animated.View>
  );
}
