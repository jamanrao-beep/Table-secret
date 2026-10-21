import FeatureGate from "@/components/FeatureGate";
import { G } from "@/lib/field-guides";
import React, { useState } from "react";
import { View } from "react-native";
import { Text } from "@/components/Typo";
import { useMenu } from "@/lib/menu-store";
import { colors } from "@/lib/theme";
import { Button, Card, ErrorText, Field, Loading, Muted, Row, Screen, ToggleRow } from "@/components/ui";

function SettingsInner() {
  const { menu, restaurantId, dirty, busy, error, update, save, reload } = useMenu();
  const [saved, setSaved] = useState(false);

  if (!menu) {
    return (
      <Screen onRefresh={reload}>
        <ErrorText>{error}</ErrorText>
        {!error ? <Loading label="Loading…" /> : <Button title="Try again" onPress={reload} />}
      </Screen>
    );
  }

  async function doSave() {
    if (await save()) {
      setSaved(true);
      setTimeout(() => setSaved(false), 2500);
    }
  }

  return (
    <View style={{ flex: 1 }}>
      <Screen>
        <Card>
          <Field guide={G.restName} label="Restaurant name" value={menu.name} maxLength={70} onChangeText={(v) => update({ ...menu, name: v })} />
          <Field
            guide={G.tagline}
            label="Welcome line / Tagline"
            value={menu.tagline}
            maxLength={120}
            onChangeText={(v) => update({ ...menu, tagline: v })}
          />
          <Field
            guide={G.menuNote}
            label="Menu note / tax and allergy information"
            value={menu.note}
            maxLength={200}
            multiline
            onChangeText={(v) => update({ ...menu, note: v })}
          />
        </Card>

        <Card>
          <ToggleRow
            label={`Customer ordering ${menu.active ? "live (accepting orders)" : "paused"}`}
            value={menu.active}
            onValueChange={(v) => update({ ...menu, active: v })}
            hint="Pausing hides ordering while keeping all dishes and history safe."
          />
        </Card>

        <Card>
          <Muted small>Permanent menu path</Muted>
          <Text style={{ color: colors.ink, fontWeight: "700" }}>/r/{restaurantId}</Text>
        </Card>

        <ErrorText>{error}</ErrorText>
        {saved ? <Text style={{ color: colors.success, fontWeight: "700" }}>Saved. Customers will see your latest changes.</Text> : null}

        <Row>
          <View style={{ flex: 1 }}>
            <Button title="Discard changes" variant="secondary" onPress={reload} disabled={!dirty || busy} />
          </View>
          <View style={{ flex: 1 }}>
            <Button title="Save" onPress={doSave} loading={busy} disabled={!dirty} />
          </View>
        </Row>
      </Screen>
    </View>
  );
}

export default function Settings() {
  return (
    <FeatureGate feature="restaurantSettings">
      <SettingsInner />
    </FeatureGate>
  );
}
