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
import { PlanRow } from "@/components/PlanCard";
import { colors } from "@/lib/theme";
import { Button, Card, ErrorText, Field, Muted, Screen, type InputRef } from "@/components/ui";
import { FadeIn, Popup } from "@/components/motion";
import Confetti from "@/components/Confetti";
import Robot from "@/components/Robot";
import { useGuide } from "@/components/Guide";

const LOGIN_DOMAIN = "as426studios.com";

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
          "Pick a login name. It always ends with @as426studios.com, and you will sign in with it and your password.",
          "Almost done! Tap a plan if you like one, or just start your free trial. Nothing is charged today.",
        ][step]
  );
  const progress = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.timing(progress, { toValue: (step + 1) / stepTitles.length, duration: 420, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start();
  }, [step, progress]);

  const loginId = `${username.trim().toLowerCase() || "yourname"}@${LOGIN_DOMAIN}`;

  function validStep(s: number) {
    if (s === 0) {
      if (!/^\S+@\S+\.\S+$/.test(contactEmail.trim())) return "Enter a valid email address, like you@gmail.com.";
      if (ownerName.trim().length < 2) return "Enter your name.";
      if (phone.trim().length < 6) return "Enter a phone number we can reach you on.";
    }
    if (s === 1) {
      if (name.trim().length < 2) return "Enter your restaurant's name.";
      if (address.trim().length < 5) return "Enter the full street address.";
      if (city.trim().length < 2) return "Enter the city.";
    }
    if (s === 2) {
      if (!/^[a-z0-9][a-z0-9._-]{2,29}$/.test(username.trim().toLowerCase())) return "Choose a login name of 3 to 30 letters, numbers, dots or dashes.";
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
          username: username.trim().toLowerCase(),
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
            Your login will be {loginId}. We will email {contactEmail.trim().toLowerCase()} as soon as {name.trim()} is approved.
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
          <View style={{ gap: 6 }}>
            <Text style={{ color: colors.ink, fontWeight: "600", fontSize: 13 }}>Pick your login name</Text>
            {userFocus ? <MiraTip guide={G.username} /> : null}
            <View style={{ flexDirection: "row", alignItems: "center", backgroundColor: "#fff", borderWidth: 1, borderColor: colors.line, borderRadius: 12, overflow: "hidden" }}>
              <Field
                label=""
                onFocus={() => setUserFocus(true)}
                onBlur={() => setUserFocus(false)}
                value={username}
                onChangeText={(t) => setUsername(t.toLowerCase().replace(/[^a-z0-9._-]/g, ""))}
                autoCapitalize="none"
                autoCorrect={false}
                placeholder="spiceroute"
                maxLength={30}
                style={{ flex: 1, borderWidth: 0, minWidth: 120 }}
              />
              <View style={{ backgroundColor: colors.brandSoft, paddingHorizontal: 12, height: 48, justifyContent: "center" }}>
                <Text style={{ color: colors.brandDark, fontWeight: "800" }}>@{LOGIN_DOMAIN}</Text>
              </View>
            </View>
            <Muted small>You will sign in as {loginId}</Muted>
          </View>
          <Field guide={G.password} label="Choose a password" value={password} onChangeText={setPassword} secureTextEntry autoCapitalize="none" hint="At least 6 characters." />
          <Field guide={G.password2} label="Confirm password" value={password2} onChangeText={setPassword2} secureTextEntry autoCapitalize="none" />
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
              {address}, {city} · {loginId}
            </Muted>
          </Card>

          <Button title="Start my free trial" onPress={submit} loading={busy} />
          <Muted small>This sends your request to our team. Nothing is charged.</Muted>
        </FadeIn>
      ) : null}
    </Screen>
  );
}
