import QrRequest from "@/components/QrRequest";
import React, { useEffect, useState } from "react";
import { Share, View } from "react-native";
import { Text } from "@/components/Typo";
import * as Clipboard from "expo-clipboard";
import QRCode from "react-native-qrcode-svg";
import { api } from "@/lib/api";
import { API_URL } from "@/lib/config";
import { useAuth } from "@/lib/auth";
import { useAppConfig } from "@/lib/app-config";
import { useMenu } from "@/lib/menu-store";
import { colors } from "@/lib/theme";
import { Button, Card, ErrorText, Loading, Muted, Screen } from "@/components/ui";

function QrScreenInner() {
  const { user } = useAuth();
  const { menu } = useMenu();
  const restaurant = user?.restaurantId || "";
  const [visible, setVisible] = useState<boolean | null>(null);
  const [name, setName] = useState("");
  const [qrSlug, setQrSlug] = useState("");
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);
  const url = `${API_URL}/r/${qrSlug || restaurant}`;

  useEffect(() => {
    (async () => {
      try {
        const d = await api<{ restaurants: { id: string; name: string; manager_qr_visible?: boolean; qr_slug?: string }[] }>("/api/restaurants?admin=1");
        const r = d.restaurants.find((x) => x.id === restaurant);
        setVisible(r ? r.manager_qr_visible !== false : true);
        setName(r?.name || "");
        if (r?.qr_slug) setQrSlug(r.qr_slug);
      } catch (e) {
        setError(e instanceof Error ? e.message : "Couldn't load QR details");
      }
    })();
  }, [restaurant]);

  if (visible === null && !error) {
    return (
      <Screen>
        <Loading />
      </Screen>
    );
  }

  if (visible === false) return <QrRequest restaurantName={name} />;

  return (
    <Screen>
      <ErrorText>{error}</ErrorText>
      <Card style={{ alignItems: "center", padding: 24, gap: 14 }}>
        <Text style={{ color: colors.muted, letterSpacing: 2, fontSize: 12, fontWeight: "700" }}>
          {(menu?.name || name).toUpperCase()}
        </Text>
        <Text style={{ fontSize: 24, fontWeight: "800", color: colors.ink, textAlign: "center" }}>
          Your table{"\n"}has a secret.
        </Text>
        <View style={{ padding: 12, backgroundColor: "#fff", borderRadius: 12 }}>
          <QRCode value={url} size={220} color={colors.ink} backgroundColor="#fff" />
        </View>
        <Text style={{ color: colors.ink }}>Scan. Discover. Enjoy.</Text>
        <Muted small>BY AS 426 STUDIOS</Muted>
      </Card>

      <Card>
        <Muted small>Customer link</Muted>
        <Text selectable style={{ color: colors.ink, fontWeight: "700" }}>
          {url}
        </Text>
      </Card>

      <Button
        title={copied ? "Copied ✓" : "Copy link"}
        variant="secondary"
        onPress={async () => {
          await Clipboard.setStringAsync(url);
          setCopied(true);
          setTimeout(() => setCopied(false), 2000);
        }}
      />
      <Button title="Share link…" onPress={() => Share.share({ message: `${menu?.name || name}: ${url}` })} />
      <Muted small>Place this QR on table cards, bills or takeaway packaging. It never changes when dishes change.</Muted>
    </Screen>
  );
}

export default function QrScreen() {
  const { user } = useAuth();
  const { restaurant } = useAppConfig();
  // Off for everyone by the global switch: same way out as when it is off for this restaurant.
  if (!restaurant.manager.qrCode) return <QrRequest restaurantName={user?.restaurantId} />;
  return <QrScreenInner />;
}
