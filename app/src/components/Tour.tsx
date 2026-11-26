import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { Animated, Easing, Modal, Pressable, useWindowDimensions, View } from "react-native";
import { Text } from "@/components/Typo";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Path } from "react-native-svg";
import * as Store from "@/lib/storage";
import { colors } from "@/lib/theme";
import Robot from "./Robot";

export type TourAction = "openDrawer" | "closeDrawer" | "openAddDish" | "closeAddDish";

export type TourStep = {
  route?: string; // the screen to move to before explaining
  target?: string; // the element to light up
  action?: TourAction; // something Mira does on screen for you (open the menu, show the dish form)
  title: string;
  text: string;
};

type Rect = { x: number; y: number; w: number; h: number };
type ViewRef = React.ComponentRef<typeof View>;

type TourApi = {
  start: (key: string, steps: TourStep[]) => void;
  startIfNew: (key: string, steps: TourStep[]) => Promise<void>;
  stop: () => void;
  active: boolean;
  register: (id: string, ref: React.RefObject<ViewRef | null>) => void;
  unregister: (id: string) => void;
  registerAction: (name: TourAction, fn: () => void) => () => void;
};

const Ctx = createContext<TourApi | null>(null);
// One tutorial per install, whoever signs in. It can always be replayed from the menu.
const DONE = (key: string) => `ts_tour_done_${key}`;

// Mira walks a new person through the app: it moves between screens, opens menus and forms and lights up what
// it is explaining. It never moves on by itself; the person taps Next, Back or Skip.
export function TourProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const [box, setBox] = useState({ w: 0, h: 0 });
  const targets = useRef<Map<string, React.RefObject<ViewRef | null>>>(new Map());
  const actions = useRef<Map<TourAction, () => void>>(new Map());
  const [steps, setSteps] = useState<TourStep[]>([]);
  const [key, setKey] = useState("");
  const [index, setIndex] = useState(0);
  const [rect, setRect] = useState<Rect | null>(null);
  const [ready, setReady] = useState(false);
  // Remounting the overlay after a step's action puts it above any sheet that action just opened.
  const [layer, setLayer] = useState(0);
  const fade = useRef(new Animated.Value(0)).current;
  const ring = useRef(new Animated.Value(0)).current;
  const active = steps.length > 0;

  const register = useCallback((id: string, ref: React.RefObject<ViewRef | null>) => {
    targets.current.set(id, ref);
  }, []);
  const unregister = useCallback((id: string) => {
    targets.current.delete(id);
  }, []);
  const registerAction = useCallback((name: TourAction, fn: () => void) => {
    actions.current.set(name, fn);
    return () => {
      if (actions.current.get(name) === fn) actions.current.delete(name);
    };
  }, []);

  const closeThings = useCallback(() => {
    actions.current.get("closeAddDish")?.();
    actions.current.get("closeDrawer")?.();
  }, []);

  const start = useCallback((k: string, s: TourStep[]) => {
    setKey(k);
    setSteps(s);
    setIndex(0);
    setRect(null);
  }, []);

  const startIfNew = useCallback(
    async (k: string, s: TourStep[]) => {
      const done = await Store.getItem(DONE(k));
      if (!done) start(k, s);
    },
    [start]
  );

  const stop = useCallback(() => {
    closeThings();
    setSteps([]);
    setRect(null);
  }, [closeThings]);

  const finish = useCallback(() => {
    if (key) Store.setItem(DONE(key), "1").catch(() => {});
    closeThings();
    setSteps([]);
    setRect(null);
  }, [key, closeThings]);

  // Run a step: tidy up the last one, move to its screen, do its action, light up its target.
  useEffect(() => {
    if (!active) return;
    const step = steps[index];
    setRect(null);
    setReady(false);
    fade.setValue(0);
    if (step.action !== "closeAddDish") actions.current.get("closeAddDish")?.();
    if (step.action !== "closeDrawer") actions.current.get("closeDrawer")?.();

    let timer: ReturnType<typeof setTimeout>;
    const t0 = setTimeout(
      () => {
        if (step.route) {
          try {
            router.navigate(step.route as any);
          } catch {}
        }
        timer = setTimeout(
          () => {
            if (step.action) actions.current.get(step.action)?.();
            let tries = 0;
            const measure = () => {
              const t = step.target ? targets.current.get(step.target)?.current : null;
              const show = () => {
                const fadeIn = () => Animated.timing(fade, { toValue: 1, duration: 250, useNativeDriver: true }).start();
                setReady(true);
                if (step.action) {
                  setLayer((l) => l + 1);
                  timer = setTimeout(fadeIn, 60);
                } else fadeIn();
              };
              if (!t) {
                if (step.target && tries++ < 8) timer = setTimeout(measure, 250);
                else show();
                return;
              }
              t.measureInWindow((x: number, y: number, w: number, h: number) => {
                if (w > 0 && h > 0) setRect({ x, y, w, h });
                show();
              });
            };
            timer = setTimeout(measure, step.action ? 450 : 120);
          },
          step.route ? 650 : 0
        );
      },
      0
    );
    return () => {
      clearTimeout(t0);
      clearTimeout(timer);
    };
  }, [index, active, steps, router, fade]);

  useEffect(() => {
    if (!active) return;
    const a = Animated.loop(
      Animated.sequence([
        Animated.timing(ring, { toValue: 1, duration: 800, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
        Animated.timing(ring, { toValue: 0, duration: 800, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
      ])
    );
    a.start();
    return () => a.stop();
  }, [active, ring]);

  const api = useMemo(
    () => ({ start, startIfNew, stop, active, register, unregister, registerAction }),
    [start, startIfNew, stop, active, register, unregister, registerAction]
  );

  const step = steps[index];
  const pad = 8;
  const radius = 16;
  const hole = rect ? { x: Math.max(0, rect.x - pad), y: Math.max(0, rect.y - pad), w: rect.w + pad * 2, h: rect.h + pad * 2 } : null;
  const bubbleOnTop = hole ? hole.y + hole.h / 2 > height * 0.55 : false;
  const last = index === steps.length - 1;
  const dim = "rgba(20,10,5,0.72)";
  // One dark sheet with a rounded window cut out of it (even-odd fill), so the lit area has soft corners.
  const sheet = (() => {
    if (!hole || !box.w) return "";
    const r = Math.min(radius, hole.w / 2, hole.h / 2);
    const { x, y, w, h } = hole;
    return `M0 0H${box.w}V${box.h}H0Z M${x + r} ${y}H${x + w - r}A${r} ${r} 0 0 1 ${x + w} ${y + r}V${y + h - r}A${r} ${r} 0 0 1 ${x + w - r} ${y + h}H${x + r}A${r} ${r} 0 0 1 ${x} ${y + h - r}V${y + r}A${r} ${r} 0 0 1 ${x + r} ${y}Z`;
  })();

  return (
    <Ctx.Provider value={api}>
      {children}
      {active && step ? (
        <Modal key={layer} visible transparent animationType="none" statusBarTranslucent onRequestClose={finish}>
        <Animated.View pointerEvents="auto" onLayout={(e) => setBox({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })} style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0, opacity: fade }}>
          {hole ? (
            <>
              <Svg width={box.w} height={box.h} style={{ position: "absolute", top: 0, left: 0 }} pointerEvents="none">
                <Path d={sheet} fill={dim} fillRule="evenodd" />
              </Svg>
              <Animated.View
                pointerEvents="none"
                style={{
                  position: "absolute",
                  left: hole.x - 2,
                  top: hole.y - 2,
                  width: hole.w + 4,
                  height: hole.h + 4,
                  borderRadius: radius + 2,
                  borderWidth: 2.5,
                  borderColor: "#FFB48A",
                  shadowColor: colors.brand,
                  shadowOpacity: 0.9,
                  shadowRadius: 14,
                  shadowOffset: { width: 0, height: 0 },
                  opacity: ring.interpolate({ inputRange: [0, 1], outputRange: [0.55, 1] }),
                  transform: [{ scale: ring.interpolate({ inputRange: [0, 1], outputRange: [1, 1.025] }) }],
                }}
              />
              <View style={{ position: "absolute", left: hole.x, top: hole.y, width: hole.w, height: hole.h }} />
            </>
          ) : (
            <View style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0, backgroundColor: dim }} />
          )}

          <View
            style={{
              position: "absolute",
              left: 12,
              right: 12,
              ...(bubbleOnTop ? { top: insets.top + 10 } : { bottom: insets.bottom + 16 }),
              flexDirection: "row",
              alignItems: "flex-end",
              gap: 6,
            }}
          >
            <Robot size={86} talking={ready} />
            <View
              style={{
                flex: 1,
                backgroundColor: "#fff",
                borderRadius: 20,
                borderBottomLeftRadius: 4,
                padding: 14,
                gap: 6,
                shadowColor: "#000",
                shadowOpacity: 0.25,
                shadowRadius: 14,
                shadowOffset: { width: 0, height: 6 },
                elevation: 8,
              }}
            >
              <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
                <Text style={{ fontSize: 12, color: colors.brandDark, fontWeight: "800", letterSpacing: 0.6 }}>
                  MIRA · {index + 1} OF {steps.length}
                </Text>
              </View>
              <Text style={{ fontSize: 17, fontWeight: "800", color: colors.ink }}>{step.title}</Text>
              <Text style={{ fontSize: 14, color: colors.muted, lineHeight: 20 }}>{step.text}</Text>
              <View style={{ height: 4, borderRadius: 2, backgroundColor: colors.line, overflow: "hidden", marginTop: 2 }}>
                <View style={{ height: 4, backgroundColor: colors.brand, width: `${Math.round(((index + 1) / steps.length) * 100)}%` }} />
              </View>
              <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 6 }}>
                <Pressable onPress={finish} hitSlop={10}>
                  <Text style={{ color: colors.muted, fontWeight: "700" }}>Skip tour</Text>
                </Pressable>
                <View style={{ flexDirection: "row", gap: 8 }}>
                  {index > 0 ? (
                    <Pressable
                      onPress={() => setIndex((i) => Math.max(0, i - 1))}
                      style={{ paddingVertical: 10, paddingHorizontal: 14, borderRadius: 12, borderWidth: 1, borderColor: colors.line }}
                    >
                      <Text style={{ fontWeight: "700", color: colors.ink }}>Back</Text>
                    </Pressable>
                  ) : null}
                  <Pressable
                    onPress={() => (last ? finish() : setIndex((i) => i + 1))}
                    style={{ paddingVertical: 10, paddingHorizontal: 18, borderRadius: 12, backgroundColor: colors.brand }}
                  >
                    <Text style={{ fontWeight: "800", color: "#fff" }}>{last ? "Finish" : "Next"}</Text>
                  </Pressable>
                </View>
              </View>
            </View>
          </View>
        </Animated.View>
        </Modal>
      ) : null}
    </Ctx.Provider>
  );
}

export function useTour() {
  const v = useContext(Ctx);
  if (!v) throw new Error("useTour must be used inside TourProvider");
  return v;
}

// Wrap anything the robot should be able to point at.
export function TourTarget({ id, children, style }: { id: string; children: React.ReactNode; style?: any }) {
  const { register, unregister } = useTour();
  const ref = useRef<ViewRef>(null);
  useEffect(() => {
    register(id, ref);
    return () => unregister(id);
  }, [id, register, unregister]);
  return (
    <View ref={ref} collapsable={false} style={style}>
      {children}
    </View>
  );
}
