import React from "react";
import { View } from "react-native";
import { Text } from "@/components/Typo";
import { useAuth } from "@/lib/auth";
import { colors } from "@/lib/theme";
import { Button, Screen } from "@/components/ui";

export default function Unsupported() {
  const { logout } = useAuth();
  return (
    <Screen edges={["top", "bottom"]}>
      <View style={{ paddingTop: 80, gap: 14 }}>
        <Text style={{ fontSize: 24, fontWeight: "800", color: colors.ink }}>Use the web dashboard</Text>
        <Text style={{ fontSize: 15, color: colors.muted, lineHeight: 22 }}>
          Super Admin tools are on the website. This app is for restaurant managers and waiters.
        </Text>
        <Button title="Sign out" onPress={logout} />
      </View>
    </Screen>
  );
}
