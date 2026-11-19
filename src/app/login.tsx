import React, { useEffect, useRef, useState } from "react";
import { G } from "@/lib/field-guides";
import { Image, Pressable, View } from "react-native";
import { Text } from "@/components/Typo";
import { useRouter } from "expo-router";
import { useAuth } from "@/lib/auth";
import { colors } from "@/lib/theme";
import { Button, ErrorText, Field, PasswordField, Screen, type InputRef } from "@/components/ui";
import { useGuide } from "@/components/Guide";
import * as Store from "@/lib/storage";

export default function Login() {
  const { login } = useAuth();
  const router = useRouter();
  // Managers and staff sign in with their restaurant code and username. A full login ID (or the Super Admin's email)
  // goes in the second box with the code left empty.
  const [restaurant, setRestaurant] = useState("");
  const [email, setEmail] = useState("");
  useEffect(() => {
    Store.getItem("ts_restaurant_code").then((v) => v && setRestaurant(v)).catch(() => {});
  }, []);
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const passRef = useRef<InputRef>(null);
  useGuide(
    error
      ? "Hmm, that did not work. Check your restaurant code, username and password and try again. Your manager gave you the restaurant code."
      : "Welcome back! Type your restaurant code, your username and your password. New restaurant? Tap Register. Just curious? Try the guest week."
  );

  async function submit() {
    if (!email.trim()) return setError("Please enter your username or login ID.");
    if (!password) return setError("Please enter your password to continue.");
    setError("");
    setBusy(true);
    try {
      await login(email, password, restaurant);
      if (restaurant.trim() && !email.includes("@")) Store.setItem("ts_restaurant_code", restaurant.trim().toLowerCase()).catch(() => {});
    } catch (e) {
      setError(e instanceof Error ? e.message : "An unexpected error occurred.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen edges={["top", "bottom"]}>
      <View style={{ alignItems: "center", gap: 10, paddingTop: 36, paddingBottom: 12 }}>
        <Image source={require("../../assets/logo.jpg")} style={{ width: 88, height: 88, borderRadius: 22 }} />
        <Text style={{ fontSize: 20, fontFamily: "display", color: colors.ink }}>Table Secret</Text>
        <Text style={{ color: colors.muted, fontSize: 14 }}>By AS 426 Studios · Team sign in</Text>
      </View>

      <ErrorText>{error}</ErrorText>

      <Field
        label="Restaurant code"
        hint="Your manager gave you this. Leave it empty if you type your full login ID."
        value={restaurant}
        onChangeText={(t) => setRestaurant(t.replace(/\s/g, ""))}
        autoCapitalize="none"
        autoCorrect={false}
        placeholder="e.g. spice-route"
        returnKeyType="next"
      />
      <Field
        guide={G.loginEmail}
        label="Username or login ID"
        value={email}
        onChangeText={(t) => setEmail(t.replace(/\s/g, ""))}
        autoCapitalize="none"
        autoComplete="username"
        autoCorrect={false}
        placeholder="e.g. rahul"
        returnKeyType="next"
        onSubmitEditing={() => passRef.current?.focus()}
      />
      <PasswordField
        guide={G.loginPassword}
        label="Password"
        value={password}
        onChangeText={setPassword}
        autoComplete="password"
        placeholder="Enter password"
        returnKeyType="go"
        onSubmitEditing={submit}
        ref={passRef}
      />

      <Button title="Sign In" onPress={submit} loading={busy} />
      <Pressable onPress={() => router.push("/forgot-password")} hitSlop={10} accessibilityRole="link">
        <Text style={{ color: colors.brandDark, fontWeight: "700", fontSize: 14, textAlign: "center", paddingVertical: 6 }}>Forgot your password?</Text>
      </Pressable>

      <View style={{ height: 1, backgroundColor: colors.line, marginVertical: 8 }} />
      <Button title="Register my restaurant" variant="secondary" onPress={() => router.push("/join")} />
      <Button title="Test as guest restaurant" variant="ghost" onPress={() => router.push("/guest")} />
      <Text style={{ color: colors.muted, fontSize: 12, textAlign: "center", marginTop: 4, lineHeight: 18 }}>
        Waiters sign in with the account their manager created for them.
      </Text>
    </Screen>
  );
}
