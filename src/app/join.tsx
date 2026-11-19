import React, { useEffect, useRef, useState } from "react";
import { G } from "@/lib/field-guides";
import { Animated, Easing, Linking, Pressable, View } from "react-native";
import { Text } from "@/components/Typo";
import * as Location from "expo-location";
import { useRouter } from "expo-router";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { usePlans, type PlanKey } from "@/lib/plans";
import TrialGlow from "@/components/TrialGlow";
import MiraTip from "@/components/MiraTip";
import EmailVerify from "@/components/EmailVerify";
import { PlanRow } from "@/components/PlanCard";
import { colors } from "@/lib/theme";
import { Button, Card, ErrorText, Field, PasswordField, Muted, Screen, type InputRef } from "@/components/ui";
import { FadeIn, Popup } from "@/components/motion";
import Confetti from "@/components/Confetti";
import Robot from "@/components/Robot";
import { useGuide } from "@/components/Guide";


type Pin = { lat: number; lng: number } | null;

// Pulls coordinates out of a pasted Google Maps link such as https://www.google.com/maps/@12.97,77.59,17z or ...?q=12.97,77.59
function parseMapsLink(text: string): Pin {
  const m = text.match(/@(-?\d+\.\d+),(-?\d+\.\d+)/) || text.match(/[?&](?:q|ll|query)=(-?\d+\.\d+),(-?\d+\.\d+)/) || text.match(/(-?\d{1,2}\.\d{3,}),\s*(-?\d{1,3}\.\d{3,})/);
  if (!m) return null;
  const lat = Number(m[1]);
  const lng = Number(m[2]);
  return Math.abs(lat) <= 90 && Math.abs(lng) <= 180 ? { lat, lng } : null;
}

const stepTitles = ["About you", "Your restaurant", "Your login", "Choose how to start"];
const stepHints = [
  "We will email you here when your restaurant is approved.",
  "Tell us where guests will find you.",
  "This is how you and your team sign in to the app.",
  "Every restaurant starts with a free trial.",
];

export default function Join() {
  const router = useRouter();
  const { user, logout } = useAuth();
  const [step, setStep] = useState(0);
  const [contactEmail, setContactEmail] = useState("");
  // Proof that they own the contact email: they type a code we email them.
  const [emailProof, setEmailProof] = useState("");
  const [ownerName, setOwnerName] = useState("");
  const [phone, setPhone] = useState("");
  const [name, setName] = useState("");
  const [address, setAddress] = useState("");
  const [city, setCity] = useState("");
  const [pin, setPin] = useState<Pin>(null);
  const [link, setLink] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [password2, setPassword2] = useState("");
  const [userFocus, setUserFocus] = useState(false);
  // The restaurant code (the part after the @): suggested from the restaurant name until they type their own, then checked.
  const [code, setCode] = useState("");
  const [codeTouched, setCodeTouched] = useState(false);
  const [codeMsg, setCodeMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [plan, setPlan] = useState<PlanKey | "trial">("trial");
  const { plans, trial, error: plansError, reload: reloadPlans } = usePlans();
  const [locBusy, setLocBusy] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);
  const [thanks, setThanks] = useState(true);
  const addressRef = useRef<InputRef>(null);
  useGuide(
    sent
      ? "Your request is with our team. Watch your inbox, we will write to you as soon as you are approved."
      : error
      ? error
      : [
          "Let's register your restaurant! Start with you. Use an email you check often, because the approval message goes there.",
          "Now your restaurant. Tap Use my current location if you're there, or paste a Google Maps link to drop a pin.",
          "Pick a restaurant code and a username. Your login will be your username, then @, then the code. For example asha@spice-route.",
          "Almost done! Tap a plan if you like one, or just start your free trial. Nothing is charged today.",
        ][step]
  );
  const progress = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.timing(progress, { toValue: (step + 1) / stepTitles.length, duration: 420, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start();
  }, [step, progress]);

  const loginId = `${username.trim().toLowerCase() || "yourname"}@your-restaurant-code`;

  function validStep(s: number) {
    if (s === 0) {
      if (!/^\S+@\S+\.\S+$/.test(contactEmail.trim())) return "Enter a valid email address, like you@gmail.com.";
      if (!emailProof) return "Please verify your email: tap Send me a code, then type the 6-digit code.";
      if (ownerName.trim().length < 2) return "Enter your name.";
      if (phone.trim().length < 6) return "Enter a phone number we can reach you on.";
    }
    if (s === 1) {
      if (name.trim().length < 2) return "Enter your restaurant's name.";
      if (address.trim().length < 5) return "Enter the full street address.";
      if (city.trim().length < 2) return "Enter the city.";
    }
    if (s === 2) {
      if (!/^[a-z0-9][a-z0-9._-]{2,29}$/.test(username.trim().toLowerCase())) return "Choose a username of 3 to 30 letters, numbers, dots or dashes.";
      if (!/^[a-z0-9](?:[a-z0-9-]{1,38}[a-z0-9])$/.test(code.trim().toLowerCase())) return "Restaurant code: 3 to 40 letters, numbers or hyphens, with no spaces.";
      if (codeMsg && !codeMsg.ok && codeMsg.text !== "Checking…") return codeMsg.text;
      if (password.length < 6) return "Choose a password with at least 6 characters.";
      if (password !== password2) return "The two passwords do not match.";
    }
    return "";
  }

  function next() {
    const problem = validStep(step);
    if (problem) return setError(problem);
    setError("");
    setStep((s) => s + 1);
  }

  useEffect(() => {
    if (codeTouched || step < 2) return;
    api<{ suggestion?: string }>(`/api/register/code?name=${encodeURIComponent(name)}`, { noAuthRedirect: true })
      .then((d) => d.suggestion && setCode((c) => (codeTouched ? c : (d.suggestion as string))))
      .catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step, codeTouched]);
  useEffect(() => {
    const c = code.trim().toLowerCase();
    if (!c) return setCodeMsg(null);
    setCodeMsg({ ok: true, text: "Checking…" });
    const t = setTimeout(() => {
      api<{ available?: boolean; reason?: string }>(`/api/register/code?code=${encodeURIComponent(c)}`, { noAuthRedirect: true })
        .then((d) => setCodeMsg(d.available ? { ok: true, text: `${c} is free ✓` } : d.reason ? { ok: false, text: d.reason } : null))
        .catch(() => setCodeMsg(null));
    }, 450);
    return () => clearTimeout(t);
  }, [code]);

  async function useMyLocation() {
    setLocBusy(true);
    setError("");
    try {
      const perm = await Location.requestForegroundPermissionsAsync();
      if (!perm.granted) throw new Error("Allow location access to drop a pin, or paste a Google Maps link below.");
      const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      setPin({ lat: pos.coords.latitude, lng: pos.coords.longitude });
      try {
        const [place] = await Location.reverseGeocodeAsync(pos.coords);
        if (place) {
          if (!city.trim() && (place.city || place.subregion)) setCity(String(place.city || place.subregion));
          if (!address.trim()) setAddress([place.name, place.street, place.district].filter(Boolean).join(", "));
        }
      } catch {}
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not get your location.");
    } finally {
      setLocBusy(false);
    }
  }

  function applyLink(text: string) {
    setLink(text);
    const p = parseMapsLink(text);
    if (p) setPin(p);
  }

  async function submit() {
    setBusy(true);
    setError("");
    try {
      await api("/api/register", {
        method: "POST",
        noAuthRedirect: true,
        body: {
          contactEmail: contactEmail.trim().toLowerCase(),
          emailProof,
          username: username.trim().toLowerCase(),
          restaurantCode: code.trim().toLowerCase(),
          password,
          planChoice: plan,
          ownerName: ownerName.trim(),
          phone: phone.trim(),
          restaurantName: name.trim(),
          address: address.trim(),
          city: city.trim(),
          lat: pin?.lat ?? null,
          lng: pin?.lng ?? null,
        },
      });
      setSent(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not send your request.");
    } finally {
      setBusy(false);
    }
  }

  async function backToSignIn() {
    if (user) await logout();
    router.replace("/login");
  }

  if (sent) {
    return (
      <Screen edges={["top", "bottom"]}>
        <View style={{ alignItems: "center", gap: 14, paddingTop: 40 }}>
          <Robot size={110} talking />
          <Text style={{ fontSize: 24, fontWeight: "800", color: colors.ink, textAlign: "center" }}>Request sent!</Text>
          <Text style={{ color: colors.muted, textAlign: "center", fontSize: 15, lineHeight: 22 }}>
            Your login will be {username.trim().toLowerCase()}@{code.trim().toLowerCase()}. We will email {contactEmail.trim().toLowerCase()} as soon as {name.trim()} is approved.
          </Text>
          <Card style={{ alignSelf: "stretch", backgroundColor: colors.brandSoft, borderColor: colors.brandLine }}>
            <Text style={{ fontWeight: "800", color: colors.ink }}>While you wait</Text>
            <Muted>Try the app as a guest first to see how orders, menus and your team work.</Muted>
          </Card>
          <Button title="Back to sign in" onPress={backToSignIn} style={{ alignSelf: "stretch" }} />
        </View>
        <Confetti play />
        <Popup
          visible={thanks}
          icon="🙏"
          tone="success"
          title="Thank you for trying to register!"
          text="Our team is verifying your details. Once it is done, you will receive an email shortly."
          actionLabel="Got it"
          onClose={() => setThanks(false)}
        />
      </Screen>
    );
  }

  return (
    <Screen edges={["top", "bottom"]}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
        <Pressable onPress={() => (step > 0 ? (setError(""), setStep(step - 1)) : router.back())} hitSlop={12}>
          <Text style={{ color: colors.brandDark, fontWeight: "800", fontSize: 15 }}>← Back</Text>
        </Pressable>
      </View>

      <View style={{ height: 8, borderRadius: 4, backgroundColor: colors.line, overflow: "hidden" }}>
        <Animated.View
          style={{ height: 8, borderRadius: 4, backgroundColor: colors.brand, width: progress.interpolate({ inputRange: [0, 1], outputRange: ["0%", "100%"] }) }}
        />
      </View>
      <Text style={{ fontSize: 24, fontWeight: "800", color: colors.ink }}>{stepTitles[step]}</Text>
      <Muted>
        Step {step + 1} of {stepTitles.length}. {stepHints[step]}
      </Muted>

      <ErrorText>{error}</ErrorText>

      {step === 0 ? (
        <FadeIn key="s0" style={{ gap: 12 }}>
          <Field
            guide={G.contactEmail}
            label="Your Gmail or work email"
            value={contactEmail}
            onChangeText={setContactEmail}
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="email"
            placeholder="you@gmail.com"
            hint="Approval and updates are sent here."
          />
          <EmailVerify email={contactEmail} onProof={setEmailProof} />
          <Field guide={G.ownerName} label="Your name" value={ownerName} onChangeText={setOwnerName} autoComplete="name" placeholder="Asha Rao" />
          <Field guide={G.phone} label="Phone number" value={phone} onChangeText={setPhone} keyboardType="phone-pad" autoComplete="tel" placeholder="98765 43210" />
          <Button title="Continue" onPress={next} />
        </FadeIn>
      ) : null}

      {step === 1 ? (
        <FadeIn key="s1" style={{ gap: 12 }}>
          <Field guide={G.restaurantName} label="Restaurant name" value={name} onChangeText={setName} placeholder="Spice Route" returnKeyType="next" onSubmitEditing={() => addressRef.current?.focus()} />
          <Field ref={addressRef} guide={G.address} label="Street address" value={address} onChangeText={setAddress} multiline placeholder="12 MG Road, near the clock tower" />
          <Field guide={G.city} label="City" value={city} onChangeText={setCity} placeholder="Bengaluru" />

          <Card style={{ gap: 10 }}>
            <Text style={{ fontWeight: "800", color: colors.ink, fontSize: 15 }}>📍 Pin your location</Text>
            <Muted small>Stand at your restaurant and tap the button. We use it to place you on the map.</Muted>
            <Button title={pin ? "Update my location" : "Use my current location"} variant="secondary" onPress={useMyLocation} loading={locBusy} />
            <Field guide={G.mapsLink} label="Or paste a Google Maps link" value={link} onChangeText={applyLink} autoCapitalize="none" autoCorrect={false} placeholder="https://maps.app.goo.gl/… or https://www.google.com/maps/@12.97,77.59" />
            {pin ? (
              <FadeIn style={{ backgroundColor: colors.successSoft, borderRadius: 12, padding: 12, gap: 6 }}>
                <Text style={{ color: colors.success, fontWeight: "800" }}>📍 Pin saved</Text>
                <Text style={{ color: colors.ink }}>{pin.lat.toFixed(5)}, {pin.lng.toFixed(5)}</Text>
                <Pressable onPress={() => Linking.openURL(`https://www.google.com/maps?q=${pin.lat},${pin.lng}`)} hitSlop={8}>
                  <Text style={{ color: colors.brandDark, fontWeight: "800" }}>Open in Google Maps ↗</Text>
                </Pressable>
              </FadeIn>
            ) : (
              <Muted small>No pin yet. You can skip this and add it later.</Muted>
            )}
          </Card>
          <Button title="Continue" onPress={next} />
        </FadeIn>
      ) : null}

      {step === 2 ? (
        <FadeIn key="s2" style={{ gap: 12 }}>
          <Field
            guide={G.restaurantCode}
            label="Your restaurant code"
            value={code}
            onChangeText={(t) => {
              setCodeTouched(true);
              setCode(t.toLowerCase().replace(/[^a-z0-9-]/g, ""));
            }}
            autoCapitalize="none"
            autoCorrect={false}
            placeholder="e.g. spice-route"
            maxLength={40}
            hint={codeMsg ? undefined : "A short name for your restaurant. Every login there ends with it. It cannot be changed later."}
          />
          {codeMsg ? <Text style={{ fontSize: 13, fontWeight: "700", color: codeMsg.ok ? colors.success : colors.danger }}>{codeMsg.text}</Text> : null}
          <View style={{ gap: 6 }}>
            <Text style={{ color: colors.ink, fontWeight: "600", fontSize: 13 }}>Pick your username</Text>
            {userFocus ? <MiraTip guide={G.username} /> : null}
            <Field
              label=""
              onFocus={() => setUserFocus(true)}
              onBlur={() => setUserFocus(false)}
              value={username}
              onChangeText={(t) => setUsername(t.toLowerCase().replace(/[^a-z0-9._-]/g, ""))}
              autoCapitalize="none"
              autoCorrect={false}
              placeholder="e.g. asha"
              maxLength={30}
            />
            <View style={{ backgroundColor: colors.brandSoft, borderRadius: 12, padding: 12, gap: 4 }}>
              <Text style={{ color: colors.brandDark, fontWeight: "800", fontSize: 13 }}>Your login will be</Text>
              <Text style={{ color: colors.ink, fontWeight: "800", fontSize: 18 }}>
                {(username.trim().toLowerCase() || "username") + "@" + (code.trim().toLowerCase() || "restaurant-code")}
              </Text>
              <Muted small>Your staff use the same restaurant code with their own usernames.</Muted>
            </View>
          </View>
          <PasswordField guide={G.password} label="Choose a password" value={password} onChangeText={setPassword} hint="At least 6 characters." />
          <PasswordField guide={G.password2} label="Confirm password" value={password2} onChangeText={setPassword2} />
          <Button title="Continue" onPress={next} />
        </FadeIn>
      ) : null}

      {step === 3 ? (
        <FadeIn key="s3" style={{ gap: 12 }}>
          {trial ? <TrialGlow trial={trial} selected={plan === "trial"} onPress={() => setPlan("trial")} /> : null}
          {plansError ? (
            <Card>
              <Text style={{ color: colors.danger }}>{plansError}</Text>
              <Button title="Try again" variant="secondary" onPress={reloadPlans} />
            </Card>
          ) : null}
          {!plans && !plansError ? <Muted>Loading the plans…</Muted> : null}
          <View style={{ gap: 10 }} accessibilityRole="radiogroup">
            {(plans || []).map((p) => (
              <PlanRow key={p.key} plan={p} selected={plan === p.key} onPress={() => setPlan(plan === p.key ? "trial" : p.key)} />
            ))}
          </View>

          {plan !== "trial" ? (
            <Muted small>
              You will try everything free for {trial ? trial.total : 14} days first. We noted your interest in the {plans?.find((x) => x.key === plan)?.label || "chosen"} plan.
            </Muted>
          ) : null}

          <Card>
            <Text style={{ fontWeight: "800", color: colors.ink }}>{name}</Text>
            <Muted small>
              {address}, {city} · username {username.trim().toLowerCase()}
            </Muted>
          </Card>

          <Button title="Start my free trial" onPress={submit} loading={busy} />
          <Muted small>This sends your request to our team. Nothing is charged.</Muted>
        </FadeIn>
      ) : null}
    </Screen>
  );
}
