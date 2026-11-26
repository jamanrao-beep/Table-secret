import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { Animated, Pressable, View } from "react-native";
import { Text } from "@/components/Typo";
import { useFocusEffect } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { api as apiFetch } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useToast } from "@/lib/toast";
import { colors } from "@/lib/theme";
import MiraChat from "./MiraChat";
import Robot from "./Robot";
import { useTour } from "./Tour";

type Placement = "top" | "bottom";
type GuideApi = { setHint: (text: string, placement?: Placement) => void; clear: () => void; visible: boolean; openChat: () => void; quiet: () => void; unseen: number };

const Ctx = createContext<GuideApi>({ setHint: () => {}, clear: () => {}, visible: false, openChat: () => {}, quiet: () => {}, unseen: 0 });

// Mira is with you from the very first screen. Before you are inside the app she reads each page to you
// in a speech bubble that tucks itself away after a few seconds. After that she is a small round button
// in the corner: tap it to ask her anything about the app.
export function GuideProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const tour = useTour();
  const toast = useToast();
  const insets = useSafeAreaInsets();
  const [hint, setHintState] = useState<{ text: string; placement: Placement } | null>(null);
  const [typed, setTyped] = useState("");
  const [collapsed, setCollapsed] = useState(false);
  const [chat, setChat] = useState(false);
  const [unseen, setUnseen] = useState(0);
  const lastUnseen = useRef(0);
  const pop = useRef(new Animated.Value(0)).current;
  const fab = useRef(new Animated.Value(0)).current;

  const preApp = !user || user.mustChangePassword;
  const hasText = !!hint && hint.text.length > 0;
  const bubbleOpen = hasText && preApp && !tour.active && !collapsed;
  const fabShown = !tour.active && !user && hasText;

  const api = useMemo<GuideApi>(
    () => ({
      setHint: (text, placement = "bottom") => setHintState((h) => (h && h.text === text && h.placement === placement ? h : { text, placement })),
      clear: () => setHintState(null),
      visible: bubbleOpen,
      openChat: () => setChat(true),
      quiet: () => setCollapsed(true),
      unseen,
    }),
    [bubbleOpen, unseen]
  );

  // A new page means a new thing to say, so show the words again.
  useEffect(() => {
    setCollapsed(false);
  }, [hint?.text]);

  // Type the words out, like Mira is talking, then tuck the bubble away so it never sits on the page.
  useEffect(() => {
    if (!hint || !hasText || !preApp || tour.active) {
      setTyped("");
      return;
    }
    setTyped("");
    Animated.spring(pop, { toValue: 1, friction: 6, tension: 90, useNativeDriver: true }).start();
    let i = 0;
    let away: ReturnType<typeof setTimeout> | undefined;
    const t = setInterval(() => {
      i += 2;
      setTyped(hint.text.slice(0, i));
      if (i >= hint.text.length) {
        clearInterval(t);
        away = setTimeout(() => setCollapsed(true), 7000);
      }
    }, 22);
    return () => {
      clearInterval(t);
      if (away) clearTimeout(away);
    };
  }, [hint, hasText, preApp, tour.active, pop]);

  useEffect(() => {
    Animated.spring(fab, { toValue: fabShown ? 1 : 0, friction: 7, tension: 80, useNativeDriver: true }).start();
  }, [fabShown, fab]);

  // Replies from our team: check now and then, show a badge, and tell the person when a new one lands.
  useEffect(() => {
    if (!user || user.mustChangePassword || user.role === "super_admin") {
      setUnseen(0);
      lastUnseen.current = 0;
      return;
    }
    let live = true;
    const check = () =>
      apiFetch<{ unseen: number }>("/api/support", { noAuthRedirect: true })
        .then((d) => {
          if (!live) return;
          setUnseen(d.unseen);
          if (d.unseen > lastUnseen.current) toast.show("Our team replied to your question. Tap Mira to read it.", "success");
          lastUnseen.current = d.unseen;
        })
        .catch(() => {});
    const first = setTimeout(check, 2500);
    const t = setInterval(check, 60000);
    return () => {
      live = false;
      clearTimeout(first);
      clearInterval(t);
    };
  }, [user, toast]);

  const typing = bubbleOpen && !!hint && typed.length < hint.text.length;
  const top = hint?.placement === "top";
  // In the app the bottom tab bar is there, so the button floats above it.
  const fabBottom = insets.bottom + (user ? 74 : 16);

  return (
    <Ctx.Provider value={api}>
      {children}

      {bubbleOpen && hint ? (
        <Animated.View
          pointerEvents="box-none"
          style={{
            position: "absolute",
            left: 10,
            right: 10,
            ...(top ? { top: insets.top + 54 } : { bottom: insets.bottom + 10 }),
            flexDirection: "row",
            alignItems: "flex-end",
            gap: 4,
            opacity: pop,
            transform: [{ translateY: pop.interpolate({ inputRange: [0, 1], outputRange: [top ? -14 : 14, 0] }) }],
          }}
        >
          <Pressable onPress={() => setCollapsed(true)} accessibilityRole="button" accessibilityLabel="Hide Mira's tip" hitSlop={6}>
            <Robot size={60} talking={typing} />
          </Pressable>
          <View
            style={{
              flex: 1,
              backgroundColor: "#fff",
              borderRadius: 18,
              borderBottomLeftRadius: 4,
              paddingVertical: 10,
              paddingHorizontal: 14,
              marginBottom: 14,
              borderWidth: 1,
              borderColor: colors.brandLine,
              shadowColor: "#000",
              shadowOpacity: 0.14,
              shadowRadius: 10,
              shadowOffset: { width: 0, height: 4 },
              elevation: 6,
            }}
          >
            <Text style={{ fontSize: 12, fontWeight: "800", color: colors.brandDark, letterSpacing: 0.6, marginBottom: 2 }}>MIRA</Text>
            <Text style={{ fontSize: 13.5, color: colors.ink, lineHeight: 19 }}>{typed}</Text>
            <Pressable onPress={() => setChat(true)} accessibilityRole="button" style={{ marginTop: 2, minHeight: 44, justifyContent: "center" }}>
              <Text style={{ color: colors.brand, fontWeight: "800", fontSize: 12.5 }}>Ask me anything →</Text>
            </Pressable>
          </View>
        </Animated.View>
      ) : null}

      {fabShown && !bubbleOpen ? (
        <Animated.View
          pointerEvents="box-none"
          style={{ position: "absolute", right: 12, bottom: fabBottom, opacity: fab, transform: [{ scale: fab.interpolate({ inputRange: [0, 1], outputRange: [0.5, 1] }) }] }}
        >
          <Pressable
            onPress={() => setChat(true)}
            accessibilityRole="button"
            accessibilityLabel="Ask Mira"
            style={({ pressed }) => ({
              width: 48,
              height: 48,
              borderRadius: 24,
              backgroundColor: "#fff",
              borderWidth: 1,
              borderColor: colors.brandLine,
              alignItems: "center",
              justifyContent: "center",
              opacity: pressed ? 0.85 : 0.96,
              shadowColor: "#1c1917",
              shadowOpacity: 0.18,
              shadowRadius: 8,
              shadowOffset: { width: 0, height: 3 },
              elevation: 5,
            })}
          >
            <Robot size={34} />
          </Pressable>
        </Animated.View>
      ) : null}

      <MiraChat
        visible={chat}
        onClose={() => setChat(false)}
        onSeen={() => {
          setUnseen(0);
          lastUnseen.current = 0;
        }}
      />
    </Ctx.Provider>
  );
}

export function useGuideSpace() {
  const g = useContext(Ctx);
  return g.visible ? 110 : 0;
}

// A page calls this with what Mira should say while it is showing. Screens stay mounted in a stack,
// so it follows which screen is in front rather than which one exists.
export function useGuide(text: string, placement: Placement = "bottom") {
  const { setHint } = useContext(Ctx);
  useFocusEffect(
    useCallback(() => {
      setHint(text, placement);
    }, [text, placement, setHint])
  );
}

export function useMira() {
  return useContext(Ctx);
}

// Mira in the header: a 44px orb. A red dot means our team has replied to a question.
export function MiraButton() {
  const { openChat, unseen } = useMira();
  return (
    <Pressable
      onPress={openChat}
      accessibilityRole="button"
      accessibilityLabel={unseen ? `Ask Mira. ${unseen} new ${unseen === 1 ? "reply" : "replies"}` : "Ask Mira"}
      style={{ width: 44, height: 44, alignItems: "center", justifyContent: "center" }}
    >
      <Robot size={30} />
      {unseen > 0 ? <View style={{ position: "absolute", top: 7, right: 7, width: 12, height: 12, borderRadius: 6, backgroundColor: colors.danger, borderWidth: 2, borderColor: "#fff" }} /> : null}
    </Pressable>
  );
}
