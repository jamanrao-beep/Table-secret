import React, { useEffect, useMemo, useRef, useState } from "react";
import { Animated, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, useWindowDimensions, View } from "react-native";
import { Text, TextInput } from "@/components/Typo";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { api, ApiError } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useAppConfig } from "@/lib/app-config";
import { ask, GREETING_RE, loadHelp, suggestions, THANKS_RE } from "@/lib/mira-kb";
import { colors } from "@/lib/theme";
import Robot from "./Robot";

type Msg = { id: number; from: "mira" | "me"; text: string; related?: { q: string }[]; offer?: boolean };

const isRealEmail = (e: string) => /^\S+@\S+\.\S+$/.test(e) && !/@as426studios\.com$/i.test(e) && !/@guest\.tablesecret\.app$/i.test(e);

type Thread = { id: string; question: string; reply: string | null; replied_at: string | null; created_at: string };

export default function MiraChat({ visible, onClose, onSeen }: { visible: boolean; onClose: () => void; onSeen?: () => void }) {
  const { user } = useAuth();
  const { guest } = useAppConfig();
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const who = guest ? "guest" : user?.role === "waiter" ? "waiter" : user ? "manager" : "anyone";
  const chips = useMemo(() => suggestions(who, !!user), [who, user]);

  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [text, setText] = useState("");
  const [thinking, setThinking] = useState(false);
  const [lastQuestion, setLastQuestion] = useState("");
  const [form, setForm] = useState(false);
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [sending, setSending] = useState(false);
  const [phone, setPhone] = useState("");
  const [formError, setFormError] = useState("");
  const scroller = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const idRef = useRef(1);
  const slide = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!visible) return;
    slide.setValue(0);
    Animated.spring(slide, { toValue: 1, friction: 9, tension: 70, useNativeDriver: true }).start();
    loadHelp();
    if (!msgs.length) {
      const first = user?.displayName ? user.displayName.split(" ")[0] : "";
      push("mira", `Hi${first ? " " + first : ""}! I'm Mira. Ask me anything about Table Secret, or tap a question below. If I can't answer, I'll send it to our team for you.`);
    }
    if (user) {
      api<{ items: Thread[]; unseen: number }>("/api/support")
        .then((d) => {
          const history: Msg[] = [];
          for (const t of d.items.slice(-6)) {
            history.push({ id: idRef.current++, from: "me", text: t.question });
            history.push({
              id: idRef.current++,
              from: "mira",
              text: t.reply ? "Reply from our team:\n\n" + t.reply : "Your question is with our team. You will get the reply here, by email and as a notification.",
            });
          }
          if (history.length) setMsgs((m) => [m[0], ...history, ...m.slice(1)].filter(Boolean));
          if (d.unseen) api("/api/support/seen", { method: "POST", body: {} }).then(() => onSeen?.()).catch(() => {});
        })
        .catch(() => {});
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible]);

  useEffect(() => {
    if (!email && user && isRealEmail(user.email)) setEmail(user.email);
    if (!name && user?.displayName) setName(user.displayName);
  }, [user, email, name]);

  function push(from: "mira" | "me", t: string, extra: Partial<Msg> = {}) {
    setMsgs((m) => [...m, { id: idRef.current++, from, text: t, ...extra }]);
    setTimeout(() => scroller.current?.scrollToEnd({ animated: true }), 60);
  }

  function reply(question: string) {
    const clean = question.trim();
    if (!clean) return;
    push("me", clean);
    setText("");
    setForm(false);
    setThinking(true);
    const lower = clean.toLowerCase();
    setTimeout(() => {
      setThinking(false);
      if (GREETING_RE.test(lower) && clean.length < 20) {
        push("mira", "Hello! What would you like to know about the app?");
        return;
      }
      if (THANKS_RE.test(lower) && clean.length < 25) {
        push("mira", "Happy to help! Ask me anything else any time.");
        return;
      }
      const found = ask(clean);
      const top = found[0];
      if (top && top.score >= 2) {
        const others = found.slice(1, 3).filter((f) => f.score >= Math.max(2, top.score * 0.6));
        push("mira", top.entry.a, { related: others.map((o) => ({ q: o.entry.q })) });
      } else {
        setLastQuestion(clean);
        push("mira", "I don't have an answer for that one yet. Want me to send it to our team? They reply to you by email.", { offer: true });
      }
    }, 450);
  }

  async function send() {
    const q = lastQuestion || [...msgs].reverse().find((m) => m.from === "me")?.text || "";
    setFormError("");
    if (form && !isRealEmail(email.trim())) {
      setFormError("Enter your real email so we can reply. Your login ID does not receive mail.");
      return;
    }
    setSending(true);
    try {
      const d = await api<{ email: string }>("/api/support", {
        method: "POST",
        body: { question: q, email: isRealEmail(email.trim()) ? email.trim() : undefined, name: name.trim() || undefined, phone: phone.trim() || undefined },
      });
      setForm(false);
      push("mira", "Sent! Our team will reply to " + d.email + ", and the answer will also show up here with a notification. Anything else I can help with?");
    } catch (e: any) {
      if (e instanceof ApiError && /email/i.test(e.message) && !form) {
        setForm(true);
        setFormError("");
      } else setFormError(e instanceof ApiError ? e.message : "Could not send. Please try again.");
    } finally {
      setSending(false);
    }
  }

  function askTeam() {
    const q = [...msgs].reverse().find((m) => m.from === "me")?.text || "";
    setLastQuestion(q);
    if (!q) {
      push("mira", "Type your question first, then tap 'Send to our team'.");
      return;
    }
    if (user) {
      send();
      return;
    }
    setForm(true);
    setTimeout(() => scroller.current?.scrollToEnd({ animated: true }), 80);
  }

  const showChips = msgs.length <= 1 && !form;

  return (
    <Modal visible={visible} animationType="none" transparent onRequestClose={onClose}>
      <Animated.View style={{ flex: 1, backgroundColor: "rgba(28,25,23,0.45)", justifyContent: "flex-end", opacity: slide }}>
        <Pressable style={{ flex: 1 }} onPress={onClose} accessibilityLabel="Close chat" />
        <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined}>
          <Animated.View
            style={{
              height: Math.min(height * 0.82, 640),
              backgroundColor: colors.cream,
              borderTopLeftRadius: 24,
              borderTopRightRadius: 24,
              paddingBottom: insets.bottom,
              transform: [{ translateY: slide.interpolate({ inputRange: [0, 1], outputRange: [Math.round(height * 0.5), 0] }) }],
            }}
          >
            <View style={{ flexDirection: "row", alignItems: "center", gap: 10, padding: 14, borderBottomWidth: 1, borderBottomColor: colors.line, backgroundColor: "#fff", borderTopLeftRadius: 24, borderTopRightRadius: 24 }}>
              <View style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: colors.brandSoft, alignItems: "center", justifyContent: "center" }}>
                <Robot size={34} talking={thinking} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 16, fontWeight: "800", color: colors.ink }}>Mira</Text>
                <Text style={{ fontSize: 12, color: colors.muted }}>Your Table Secret guide · works offline</Text>
              </View>
              <Pressable onPress={onClose} hitSlop={12} accessibilityRole="button" accessibilityLabel="Close">
                <Ionicons name="close" size={24} color={colors.ink} />
              </Pressable>
            </View>

            <ScrollView ref={scroller} style={{ flex: 1 }} contentContainerStyle={{ padding: 14, gap: 10 }} keyboardShouldPersistTaps="handled">
              {msgs.map((m) => (
                <View key={m.id} style={{ alignItems: m.from === "me" ? "flex-end" : "flex-start", gap: 6 }}>
                  <View
                    style={{
                      maxWidth: "88%",
                      backgroundColor: m.from === "me" ? colors.brand : "#fff",
                      borderRadius: 16,
                      borderBottomRightRadius: m.from === "me" ? 4 : 16,
                      borderBottomLeftRadius: m.from === "me" ? 16 : 4,
                      paddingVertical: 10,
                      paddingHorizontal: 13,
                      borderWidth: m.from === "me" ? 0 : 1,
                      borderColor: colors.line,
                    }}
                  >
                    <Text style={{ color: m.from === "me" ? "#fff" : colors.ink, fontSize: 14.5, lineHeight: 21 }}>{m.text}</Text>
                  </View>
                  {m.related?.length ? (
                    <View style={{ gap: 6, alignItems: "flex-start" }}>
                      <Text style={{ fontSize: 12, color: colors.muted }}>You may also want to know</Text>
                      {m.related.map((r) => (
                        <Chip key={r.q} label={r.q} onPress={() => reply(r.q)} />
                      ))}
                    </View>
                  ) : null}
                  {m.offer && !form ? (
                    <Pressable
                      onPress={() => (user ? send() : setForm(true))}
                      accessibilityRole="button"
                      style={{ flexDirection: "row", alignItems: "center", gap: 8, backgroundColor: colors.brand, borderRadius: 999, paddingVertical: 10, paddingHorizontal: 16 }}
                    >
                      <Ionicons name="mail-outline" size={18} color="#fff" />
                      <Text style={{ color: "#fff", fontWeight: "800" }}>Send this to our team</Text>
                    </Pressable>
                  ) : null}
                </View>
              ))}

              {thinking ? (
                <View style={{ alignSelf: "flex-start", backgroundColor: "#fff", borderRadius: 16, paddingVertical: 10, paddingHorizontal: 16, borderWidth: 1, borderColor: colors.line }}>
                  <Text style={{ color: colors.muted, fontSize: 18, letterSpacing: 2 }}>•••</Text>
                </View>
              ) : null}

              {form ? (
                <View style={{ backgroundColor: "#fff", borderRadius: 16, padding: 14, gap: 8, borderWidth: 1, borderColor: colors.brandLine }}>
                  <Text style={{ fontWeight: "800", color: colors.ink }}>Send to our team</Text>
                  <Text style={{ color: colors.muted, fontSize: 13 }}>“{lastQuestion}”</Text>
                  <Field value={name} onChangeText={setName} placeholder="Your name (optional)" />
                  <Field value={email} onChangeText={setEmail} placeholder="Your email, for the reply" keyboardType="email-address" />
                  <Field value={phone} onChangeText={setPhone} placeholder="Phone (optional)" keyboardType="phone-pad" />
                  {formError ? <Text style={{ color: colors.danger, fontSize: 13 }}>{formError}</Text> : null}
                  <View style={{ flexDirection: "row", gap: 8 }}>
                    <Pressable onPress={() => setForm(false)} style={{ paddingVertical: 11, paddingHorizontal: 16, borderRadius: 12, borderWidth: 1, borderColor: colors.line }}>
                      <Text style={{ fontWeight: "700", color: colors.ink }}>Cancel</Text>
                    </Pressable>
                    <Pressable
                      onPress={sending ? undefined : send}
                      style={{ flex: 1, paddingVertical: 11, borderRadius: 12, backgroundColor: colors.brand, alignItems: "center", opacity: sending ? 0.6 : 1 }}
                    >
                      <Text style={{ fontWeight: "800", color: "#fff" }}>{sending ? "Sending…" : "Send"}</Text>
                    </Pressable>
                  </View>
                </View>
              ) : null}

              {showChips ? (
                <View style={{ gap: 8, marginTop: 4 }}>
                  <Text style={{ fontSize: 12, fontWeight: "700", color: colors.muted, letterSpacing: 0.5 }}>POPULAR QUESTIONS</Text>
                  <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
                    {chips.map((c) => (
                      <Chip key={c.id} label={c.q} onPress={() => reply(c.q)} />
                    ))}
                  </View>
                </View>
              ) : null}
            </ScrollView>

            <View style={{ padding: 10, paddingTop: 8, flexDirection: "row", gap: 8, alignItems: "center", borderTopWidth: 1, borderTopColor: colors.line, backgroundColor: "#fff" }}>
              <TextInput
                value={text}
                onChangeText={setText}
                placeholder="Ask Mira a question…"
                placeholderTextColor={colors.placeholder}
                returnKeyType="send"
                onSubmitEditing={() => reply(text)}
                style={{ flex: 1, minHeight: 44, borderRadius: 22, backgroundColor: colors.cream, paddingHorizontal: 16, color: colors.ink, fontSize: 15 }}
              />
              <Pressable
                onPress={() => reply(text)}
                accessibilityRole="button"
                accessibilityLabel="Send"
                style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: text.trim() ? colors.brand : "#d6d3d1", alignItems: "center", justifyContent: "center" }}
              >
                <Ionicons name="arrow-up" size={22} color="#fff" />
              </Pressable>
              <Pressable onPress={askTeam} accessibilityRole="button" accessibilityLabel="Email our team" hitSlop={6} style={{ width: 44, height: 44, borderRadius: 22, borderWidth: 1, borderColor: colors.line, alignItems: "center", justifyContent: "center" }}>
                <Ionicons name="mail-outline" size={20} color={colors.brandDark} />
              </Pressable>
            </View>
          </Animated.View>
        </KeyboardAvoidingView>
      </Animated.View>
    </Modal>
  );
}

function Chip({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => ({
        backgroundColor: pressed ? colors.brandSoft : "#fff",
        borderRadius: 999,
        borderWidth: 1,
        borderColor: colors.brandLine,
        paddingVertical: 8,
        paddingHorizontal: 13,
      })}
    >
      <Text style={{ color: colors.brandDark, fontWeight: "700", fontSize: 13.5 }}>{label}</Text>
    </Pressable>
  );
}

function Field(props: React.ComponentProps<typeof TextInput>) {
  return (
    <TextInput
      {...props}
      autoCapitalize="none"
      placeholderTextColor={colors.placeholder}
      style={{ minHeight: 44, borderRadius: 12, borderWidth: 1, borderColor: colors.line, paddingHorizontal: 12, color: colors.ink, backgroundColor: colors.cream }}
    />
  );
}
