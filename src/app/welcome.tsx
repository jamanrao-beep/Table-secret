import React, { useEffect, useRef, useState } from "react";
import { Animated, Easing, Image, Pressable, useWindowDimensions, View } from "react-native";
import { Text } from "@/components/Typo";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import * as Store from "@/lib/storage";
import { colors } from "@/lib/theme";
import { Button } from "@/components/ui";
import { useGuide } from "@/components/Guide";

export const ONBOARDED_KEY = "ts_onboarded";

const slides = [
  { icon: "restaurant-outline", title: "Meet Table Secret", text: "A smarter way to run your restaurant. QR menus, live orders and happy guests, all in one app." },
  { icon: "qr-code-outline", title: "Scan. Order. Done.", text: "Guests scan the QR on their table, browse your menu and order. No app to install and no waiting for a menu." },
  { icon: "notifications-outline", title: "Your kitchen, live", text: "New orders ring your phone instantly. Accept, prepare and deliver in a tap, and answer Call waiter or Bill requests." },
  { icon: "key-outline", title: "Secrets guests love", text: "Hide secret dishes, add a taste quiz and table games, collect private reviews and see your best sellers every day." },
  { icon: "trending-up-outline", title: "Grow with confidence", text: "Start with a free trial. Add dishes, waiters and track sales. Try it first as a guest, no sign-up needed." },
];

export default function Welcome() {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const [phase, setPhase] = useState<"splash" | "slides">("splash");
  const [page, setPage] = useState(0);
  const scroller = useRef<any>(null);
  const scrollX = useRef(new Animated.Value(0)).current;
  const float = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const a = Animated.loop(
      Animated.sequence([
        Animated.timing(float, { toValue: 1, duration: 3200, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        Animated.timing(float, { toValue: 0, duration: 3200, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      ])
    );
    a.start();
    return () => a.stop();
  }, [float]);

  // splash: the logo pops in, flashes, then everything fades away
  const pop = useRef(new Animated.Value(0)).current;
  const flash = useRef(new Animated.Value(0)).current;
  const out = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    Animated.sequence([
      Animated.spring(pop, { toValue: 1, friction: 5, tension: 70, useNativeDriver: true }),
      Animated.sequence([
        Animated.timing(flash, { toValue: 1, duration: 160, useNativeDriver: true }),
        Animated.timing(flash, { toValue: 0, duration: 160, useNativeDriver: true }),
        Animated.timing(flash, { toValue: 1, duration: 160, useNativeDriver: true }),
        Animated.timing(flash, { toValue: 0, duration: 260, useNativeDriver: true }),
      ]),
      Animated.delay(250),
      Animated.timing(out, { toValue: 0, duration: 320, easing: Easing.in(Easing.quad), useNativeDriver: true }),
    ]).start(() => setPhase("slides"));
  }, [pop, flash, out]);

  useGuide(
    phase === "splash"
      ? ""
      : [
          "Hi, I'm Mira! I'll be with you from the very start. Swipe or tap Next to see what Table Secret does.",
          "Guests scan the QR on their table to see your menu and order, so nothing to install for them.",
          "Orders ring your phone the moment they arrive, and you run the whole kitchen from one screen.",
          "Add secret dishes, a taste quiz and table games, and read private reviews.",
          "Ready? Join the team, or try it free as a guest. Already registered? Sign in at the bottom.",
        ][page] || "",
    "top"
  );
  async function finishOnboarding() {
    await Store.setItem(ONBOARDED_KEY, "1");
  }

  async function guest() {
    await finishOnboarding();
    router.replace("/guest");
  }

  async function go(path: "/join" | "/login") {
    await finishOnboarding();
    router.replace(path);
  }

  if (phase === "splash") {
    return (
      <View style={{ flex: 1, backgroundColor: colors.brand, alignItems: "center", justifyContent: "center" }}>
        <Animated.View
          style={{
            opacity: out,
            alignItems: "center",
            transform: [{ scale: pop.interpolate({ inputRange: [0, 1], outputRange: [0.4, 1] }) }],
          }}
        >
          <View>
            <Image source={require("../../assets/logo.jpg")} style={{ width: 150, height: 150, borderRadius: 36 }} />
            <Animated.View
              pointerEvents="none"
              style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0, borderRadius: 36, backgroundColor: "#fff", opacity: flash.interpolate({ inputRange: [0, 1], outputRange: [0, 0.55] }) }}
            />
          </View>
          <Text style={{ marginTop: 22, fontSize: 22, fontFamily: "display", color: "#fff", letterSpacing: 1 }}>Table Secret</Text>
          <Text style={{ marginTop: 4, fontSize: 13, color: "#fff", letterSpacing: 2 }}>BY AS 426 STUDIOS</Text>
        </Animated.View>
      </View>
    );
  }

  const last = page === slides.length - 1;


  return (
    <LinearGradient colors={["#ffffff", "#f8f7f5", "#fdeee3"]} style={{ flex: 1 }}>
      <SafeAreaView style={{ flex: 1 }}>
        <View style={{ flexDirection: "row", justifyContent: "flex-end", padding: 14, height: 52 }}>
          {!last ? (
            <Pressable onPress={() => scroller.current?.scrollTo({ x: width * (slides.length - 1), animated: true })} hitSlop={10}>
              <Text style={{ color: colors.muted, fontWeight: "700", fontSize: 15 }}>Skip</Text>
            </Pressable>
          ) : null}
        </View>

        {/* soft floating bubbles behind the slides */}
        {[
          { l: "6%", t: "12%", s: 120, d: 14 },
          { l: "70%", t: "26%", s: 90, d: -18 },
          { l: "30%", t: "58%", s: 150, d: 22 },
        ].map((b, i) => (
          <Animated.View
            key={i}
            pointerEvents="none"
            style={{
              position: "absolute",
              left: b.l as any,
              top: b.t as any,
              width: b.s,
              height: b.s,
              borderRadius: b.s / 2,
              backgroundColor: "rgba(223,77,3,0.06)",
              transform: [{ translateY: float.interpolate({ inputRange: [0, 1], outputRange: [0, b.d] }) }],
            }}
          />
        ))}

        <Animated.ScrollView
          ref={scroller}
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          onMomentumScrollEnd={(e: any) => setPage(Math.round(e.nativeEvent.contentOffset.x / width))}
          onScroll={Animated.event([{ nativeEvent: { contentOffset: { x: scrollX } } }], {
            useNativeDriver: false,
            listener: (e: any) => setPage(Math.round(e.nativeEvent.contentOffset.x / width)),
          })}
          scrollEventThrottle={16}
          style={{ flex: 1 }}
        >
          {slides.map((s, i) => {
            const range = [(i - 1) * width, i * width, (i + 1) * width];
            return (
              <View key={i} style={{ width, paddingHorizontal: 28, alignItems: "center", justifyContent: "center", gap: 18 }}>
                <Animated.View
                  style={{
                    width: 190,
                    height: 190,
                    borderRadius: 95,
                    backgroundColor: "#fff",
                    borderWidth: 1,
                    borderColor: colors.brandLine,
                    shadowColor: colors.brand,
                    shadowOpacity: 0.14,
                    shadowRadius: 24,
                    shadowOffset: { width: 0, height: 10 },
                    elevation: 4,
                    alignItems: "center",
                    justifyContent: "center",
                    opacity: scrollX.interpolate({ inputRange: range, outputRange: [0.2, 1, 0.2], extrapolate: "clamp" }),
                    transform: [
                      { scale: scrollX.interpolate({ inputRange: range, outputRange: [0.6, 1, 0.6], extrapolate: "clamp" }) },
                      { translateX: scrollX.interpolate({ inputRange: range, outputRange: [width * 0.35, 0, -width * 0.35], extrapolate: "clamp" }) },
                    ],
                  }}
                >
                  <Ionicons name={s.icon as any} size={84} color={colors.brand} />
                </Animated.View>
                <Animated.View
                  style={{
                    alignItems: "center",
                    gap: 14,
                    opacity: scrollX.interpolate({ inputRange: range, outputRange: [0, 1, 0], extrapolate: "clamp" }),
                    transform: [{ translateY: scrollX.interpolate({ inputRange: range, outputRange: [30, 0, 30], extrapolate: "clamp" }) }],
                  }}
                >
                  <Text style={{ fontSize: 20, lineHeight: 30, fontFamily: "display", color: colors.ink, textAlign: "center" }}>{s.title}</Text>
                  <Text style={{ fontSize: 16, color: colors.muted, textAlign: "center", lineHeight: 24 }}>{s.text}</Text>
                </Animated.View>
              </View>
            );
          })}
        </Animated.ScrollView>

        <View style={{ flexDirection: "row", justifyContent: "center", gap: 8, paddingVertical: 14 }}>
          {slides.map((_, i) => {
            const range = [(i - 1) * width, i * width, (i + 1) * width];
            return (
              <Animated.View
                key={i}
                style={{
                  height: 8,
                  borderRadius: 4,
                  backgroundColor: colors.brand,
                  width: scrollX.interpolate({ inputRange: range, outputRange: [8, 28, 8], extrapolate: "clamp" }),
                  opacity: scrollX.interpolate({ inputRange: range, outputRange: [0.4, 1, 0.4], extrapolate: "clamp" }),
                }}
              />
            );
          })}
        </View>

        <View style={{ paddingHorizontal: 22, paddingBottom: 18, gap: 10, minHeight: 170 }}>
          {last ? (
            <>
              <Button title="Join the Table Secret team" onPress={() => go("/join")} />
              <Button title="Test as guest restaurant" variant="secondary" onPress={guest} />
              <Pressable onPress={() => go("/login")} hitSlop={10} style={{ alignItems: "center", paddingTop: 4 }}>
                <Text style={{ color: colors.brandDark, fontWeight: "700" }}>I already have an account · Sign in</Text>
              </Pressable>
            </>
          ) : (
            <Button
              title="Next"
              onPress={() => scroller.current?.scrollTo({ x: width * (page + 1), animated: true })}
            />
          )}
        </View>
      </SafeAreaView>
    </LinearGradient>
  );
}
