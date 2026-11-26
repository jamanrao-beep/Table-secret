import React, { useState } from "react";
import { Linking, View } from "react-native";
import { Text } from "@/components/Typo";
import { api } from "@/lib/api";
import { useAppConfig } from "@/lib/app-config";
import { colors } from "@/lib/theme";
import { Button, Card, ErrorText, H2, Muted, Screen } from "./ui";

// Shown when the QR code is switched off for this restaurant. The manager can ask for it from here: the request
// reaches the Super Admin's Queries table (and inbox) with the restaurant and contact details attached.
export default function QrRequest({ restaurantName }: { restaurantName?: string }) {
  const { contactEmail } = useAppConfig();
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function request() {
    setBusy(true);
    setError("");
    try {
      await api("/api/support", {
        method: "POST",
        body: { question: `Please turn on the QR code and customer link for ${restaurantName || "my restaurant"}. I need it for table cards.` },
      });
      setSent(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not send the request.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen>
      <Card style={{ alignItems: "center", padding: 26, gap: 10 }}>
        <H2>Your QR code is not switched on yet</H2>
        <Muted>Table Secret turns the QR code on for each restaurant. Ask for it here and we will switch it on, or reply if we need anything from you.</Muted>
        {sent ? (
          <View style={{ backgroundColor: colors.brandSoft, borderRadius: 12, padding: 12 }}>
            <Text style={{ color: colors.brandDark, fontWeight: "800", textAlign: "center" }}>Request sent. We will get back to you soon.</Text>
          </View>
        ) : (
          <Button title="Request QR access" onPress={request} loading={busy} />
        )}
        <ErrorText>{error}</ErrorText>
        {contactEmail ? (
          <Text style={{ color: colors.muted, textAlign: "center" }}>
            Or write to us at{" "}
            <Text style={{ color: colors.brandDark, fontWeight: "800" }} onPress={() => Linking.openURL(`mailto:${contactEmail}`)}>
              {contactEmail}
            </Text>
          </Text>
        ) : null}
      </Card>
    </Screen>
  );
}
