import React from "react";
import { useAppConfig, type ManagerFeatures } from "@/lib/app-config";
import { Card, H2, Muted, Screen } from "./ui";

// Shows a friendly message instead of a screen the Super Admin has switched off.
export default function FeatureGate({ feature, children }: { feature: keyof ManagerFeatures; children: React.ReactNode }) {
  const { restaurant } = useAppConfig();
  if (restaurant.manager[feature]) return <>{children}</>;
  return (
    <Screen>
      <Card style={{ alignItems: "center", padding: 28 }}>
        <H2>Turned off for your restaurant</H2>
        <Muted>The Super Admin has switched this feature off in the app. Please contact them if you need it.</Muted>
      </Card>
    </Screen>
  );
}
