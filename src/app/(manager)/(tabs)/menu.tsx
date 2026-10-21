import FeatureGate from "@/components/FeatureGate";
import React, { useEffect, useState } from "react";
import { View } from "react-native";
import { Text } from "@/components/Typo";
import { Ionicons } from "@expo/vector-icons";
import { useMenu, type Dish } from "@/lib/menu-store";
import { useToast } from "@/lib/toast";
import { useAppConfig } from "@/lib/app-config";
import { useUpsell } from "@/lib/upsell";
import { TourTarget, useTour } from "@/components/Tour";
import { rupees } from "@/lib/orders";
import { colors } from "@/lib/theme";
import { Badge, Button, Card, Empty, ErrorText, H2, Loading, Muted, Row, Screen, ToggleRow } from "@/components/ui";
import DishEditor, { blankDish } from "@/components/DishEditor";

function newId() {
  return `d_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
}

function MenuManagerInner() {
  const { menu, dirty, busy, error, bestSellerId, topRatedId, update, save, reload } = useMenu();
  const toast = useToast();
  const { guest, guestLimits } = useAppConfig();
  const upsell = useUpsell();
  const tour = useTour();
  const [editing, setEditing] = useState<Dish | null>(null);
  useEffect(() => {
    const a = tour.registerAction("openAddDish", () => setEditing(blankDish("tour-demo")));
    const b = tour.registerAction("closeAddDish", () => setEditing(null));
    return () => {
      a();
      b();
    };
  }, [tour]);
  const [saved, setSaved] = useState(false);

  if (!menu) {
    return (
      <Screen onRefresh={reload}>
        <ErrorText>{error}</ErrorText>
        {!error ? <Loading label="Loading menu…" /> : <Button title="Try again" onPress={reload} />}
      </Screen>
    );
  }

  const exists = !!editing && menu.dishes.some((d) => d.id === editing.id);
  const available = menu.dishes.filter((d) => d.available).length;
  const secret = menu.dishes.filter((d) => d.secret).length;

  async function doSave() {
    const ok = await save();
    if (ok) {
      toast.show("Menu saved. Customers see your changes.", "success");
      setSaved(true);
      setTimeout(() => setSaved(false), 2500);
    }
  }

  return (
    <View style={{ flex: 1 }}>
      <Screen onRefresh={() => (dirty ? toast.show("Save or discard your draft first.", "info") : reload())}>
        <Row style={{ gap: 8 }}>
          {(
            [
              ["Dishes", menu.dishes.length],
              ["Available", available],
              ["Secret", secret],
            ] as const
          ).map(([label, n]) => (
            <Card key={label} style={{ flex: 1, alignItems: "center", padding: 12 }}>
              <Text style={{ fontSize: 22, fontWeight: "800", color: colors.ink }}>{n}</Text>
              <Muted small>{label}</Muted>
            </Card>
          ))}
        </Row>

        <Row style={{ justifyContent: "space-between" }}>
          <View style={{ flex: 1 }}>
            <H2>Your dishes</H2>
            <Muted small>Changes go live when you save.</Muted>
          </View>
          <TourTarget id="addDish">
            <Button
              title={guest && !!guestLimits && menu.dishes.length >= guestLimits.dishes ? "🔒 Add dish" : "+ Add dish"}
              small
              onPress={() =>
                guest && !!guestLimits && menu.dishes.length >= guestLimits.dishes
                  ? upsell("More dishes", `The guest sandbox holds up to ${guestLimits?.dishes} dishes. Register your restaurant to add as many as you like.`)
                  : setEditing(blankDish(newId()))
              }
            />
          </TourTarget>
        </Row>

        <ErrorText>{error}</ErrorText>

        <TourTarget id="dishList" style={{ gap: 12 }}>
        {menu.dishes.map((d) => (
          <Card key={d.id}>
            <Row style={{ justifyContent: "space-between", alignItems: "flex-start" }}>
              <View style={{ flex: 1, gap: 2 }}>
                <Row style={{ flexWrap: "wrap" }}>
                  <Text style={{ fontSize: 16, fontWeight: "700", color: colors.ink }}>{d.name}</Text>
                  {d.secret ? <Badge label="SECRET" bg={colors.brandSoft} fg={colors.brandDark} /> : null}
                  {bestSellerId === d.id ? <Badge label="BEST SELLER" bg={colors.warnSoft} fg={colors.warn} /> : null}
                  {topRatedId === d.id ? <Badge label="TOP RATED" bg={colors.successSoft} fg={colors.success} /> : null}
                </Row>
                <Muted small>
                  {d.category} · {d.veg ? "Vegetarian" : "Non-vegetarian"}
                </Muted>
              </View>
              <Text style={{ fontSize: 16, fontWeight: "800", color: colors.ink }}>{rupees(d.price)}</Text>
            </Row>
            <Row style={{ justifyContent: "space-between" }}>
              <View style={{ flex: 1 }}>
                <ToggleRow
                  label={d.available ? "Available" : "Sold out"}
                  value={d.available}
                  onValueChange={(v) =>
                    update({ ...menu, dishes: menu.dishes.map((x) => (x.id === d.id ? { ...x, available: v } : x)) })
                  }
                />
              </View>
              <Button title="Edit" variant="secondary" small onPress={() => setEditing({ ...d })} />
            </Row>
          </Card>
        ))}
        </TourTarget>

        {!menu.dishes.length ? (
          <Empty title="A new menu starts here." text="Add the first dish to bring this restaurant to life." />
        ) : null}

        <Card style={{ backgroundColor: colors.brandSoft, borderColor: colors.brandLine, flexDirection: "row", gap: 12 }}>
          <Ionicons name="lock-closed-outline" size={22} color={colors.brandDark} />
          <View style={{ flex: 1 }}>
            <Text style={{ fontWeight: "700", color: colors.ink }}>Give them something to discover.</Text>
            <Muted small>Mark a dish as secret to put it behind the customer's Unlock the secret button.</Muted>
          </View>
        </Card>
        <View style={{ height: 70 }} />
      </Screen>

      {dirty || saved ? (
        <View
          style={{
            position: "absolute",
            left: 16,
            right: 16,
            bottom: 16,
            backgroundColor: saved ? colors.success : colors.dark,
            borderRadius: 16,
            padding: 12,
            flexDirection: "row",
            alignItems: "center",
            gap: 12,
          }}
        >
          <Text style={{ color: "#fff", flex: 1, fontWeight: "700" }}>
            {saved ? "Menu saved. Customers see your changes." : "Unsaved menu changes"}
          </Text>
          {!saved ? (
            <>
              <Button title="Discard" variant="secondary" small onPress={reload} disabled={busy} />
              <Button title="Save" small onPress={doSave} loading={busy} />
            </>
          ) : null}
        </View>
      ) : null}

      <DishEditor
        dish={editing}
        existing={exists}
        categories={menu.dishes.map((d) => d.category.trim())}
        onClose={() => setEditing(null)}
        onKeep={(d) => {
          const has = menu.dishes.some((x) => x.id === d.id);
          update({ ...menu, dishes: has ? menu.dishes.map((x) => (x.id === d.id ? d : x)) : [...menu.dishes, d] });
          setEditing(null);
        }}
        onRemove={(id) => {
          update({ ...menu, dishes: menu.dishes.filter((x) => x.id !== id) });
          setEditing(null);
        }}
      />
    </View>
  );
}

export default function MenuManager() {
  return (
    <FeatureGate feature="menuEditing">
      <MenuManagerInner />
    </FeatureGate>
  );
}
