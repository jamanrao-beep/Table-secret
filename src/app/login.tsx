import React, { useRef, useState } from "react";
import { G } from "@/lib/field-guides";
import { Image, Pressable, View } from "react-native";
import { Text } from "@/components/Typo";
import { useRouter } from "expo-router";
import { useAuth } from "@/lib/auth";
import { colors } from "@/lib/theme";
import { Button, ErrorText, Field, Screen, type InputRef } from "@/components/ui";
import { useGuide } from "@/components/Guide";

export default function Login() {
  const { login } = useAuth();
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const passRef = useRef<InputRef>(null);
  useGuide(
    error
      ? "Hmm, that did not work. Check your login ID and password and try again. Your login ID looks like name@as426studios.com."
      : "Welcome back! Type your login ID, like name@as426studios.com, and your password. New restaurant? Tap Register. Just curious? Try the guest week."
  );

  async function submit() {
    if (!email.trim()) return setError("Please enter your sign-in email.");
    if (!password) return setError("Please enter your password to continue.");
    setError("");
    setBusy(true);
    try {
      await login(email, password);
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
        guide={G.loginEmail}
        label="Email"
        value={email}
        onChangeText={setEmail}
        keyboardType="email-address"
        autoCapitalize="none"
        autoComplete="email"
        autoCorrect={false}
        placeholder="you@restaurant.com"
        returnKeyType="next"
        onSubmitEditing={() => passRef.current?.focus()}
      />
      <View style={{ gap: 6 }}>
        <Field
          guide={G.loginPassword}
          label="Password"
          value={password}
          onChangeText={setPassword}
          secureTextEntry={!show}
          autoCapitalize="none"
          autoComplete="password"
          placeholder="Enter password"
          returnKeyType="go"
          onSubmitEditing={submit}
          ref={passRef}
        />
        <Pressable onPress={() => setShow((v) => !v)} hitSlop={10}>
          <Text style={{ color: colors.brandDark, fontWeight: "700", fontSize: 13 }}>
            {show ? "Hide password" : "Show password"}
          </Text>
        </Pressable>
      </View>

      <Button title="Sign In" onPress={submit} loading={busy} />

      <View style={{ height: 1, backgroundColor: colors.line, marginVertical: 8 }} />
      <Button title="Register my restaurant" variant="secondary" onPress={() => router.push("/join")} />
      <Button title="Test as guest restaurant" variant="ghost" onPress={() => router.push("/guest")} />
      <Text style={{ color: colors.muted, fontSize: 12, textAlign: "center", marginTop: 4, lineHeight: 18 }}>
        Waiters sign in with the account their manager created for them.
      </Text>
    </Screen>
  );
}
