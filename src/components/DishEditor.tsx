import React, { useEffect, useState } from "react";
import { G } from "@/lib/field-guides";
import { Image, View } from "react-native";
import { Text } from "@/components/Typo";
import * as ImagePicker from "expo-image-picker";
import * as ImageManipulator from "expo-image-manipulator";
import { colors } from "@/lib/theme";
import { useConfirm } from "@/lib/confirm";
import { useAppConfig } from "@/lib/app-config";
import { useUpsell } from "@/lib/upsell";
import type { Dish } from "@/lib/menu-store";
import { Button, Chip, ChipRow, ErrorText, Field, Muted, Sheet, ToggleRow } from "./ui";

const POPULAR = [
  "Starters",
  "Small plates",
  "Big plates",
  "Main Course",
  "Rice & Biryani",
  "Breads & Naan",
  "Drinks",
  "Beverages",
  "Sweet endings",
  "Desserts",
  "Snacks & Sides",
  "Soups & Salads",
  "Chef Specials",
];

export const blankDish = (id: string): Dish => ({
  id,
  name: "",
  description: "",
  price: 0,
  category: "Small plates",
  veg: true,
  available: true,
  secret: false,
  allergens: "",
  spice: "mild",
  taste: "savoury",
});

// Same limit the server enforces for a dish photo.
const MAX_IMAGE = 110000;

async function pickPhoto(): Promise<string> {
  const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!perm.granted) throw new Error("Allow photo access to add a dish photo.");
  const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], quality: 1 });
  if (res.canceled || !res.assets?.[0]) return "";
  const asset = res.assets[0];
  const width = Math.min(640, asset.width || 640);
  for (const q of [0.7, 0.55, 0.4, 0.3]) {
    const out = await ImageManipulator.manipulateAsync(asset.uri, [{ resize: { width } }], {
      compress: q,
      format: ImageManipulator.SaveFormat.JPEG,
      base64: true,
    });
    const url = `data:image/jpeg;base64,${out.base64}`;
    if (url.length < MAX_IMAGE) return url;
  }
  throw new Error("That photo is too large. Try a smaller image.");
}

export default function DishEditor({
  dish,
  existing,
  categories,
  onClose,
  onKeep,
  onRemove,
}: {
  dish: Dish | null;
  existing: boolean;
  categories: string[];
  onClose: () => void;
  onKeep: (d: Dish) => void;
  onRemove: (id: string) => void;
}) {
  const confirm = useConfirm();
  const { guest } = useAppConfig();
  const upsell = useUpsell();
  const [d, setD] = useState<Dish | null>(dish);
  const [price, setPrice] = useState("");
  const [custom, setCustom] = useState(false);
  const [error, setError] = useState("");
  const [photoBusy, setPhotoBusy] = useState(false);

  useEffect(() => {
    setD(dish);
    setPrice(dish ? String(dish.price || "") : "");
    setCustom(false);
    setError("");
  }, [dish]);

  if (!d) return null;
  const set = (patch: Partial<Dish>) => setD((cur) => (cur ? { ...cur, ...patch } : cur));

  const known = Array.from(new Set(categories.filter(Boolean)));
  const suggestions = POPULAR.filter((c) => !known.some((k) => k.toLowerCase() === c.toLowerCase()));

  function keep() {
    if (!d) return;
    const value = Number(price);
    if (!d.name.trim()) return setError("Please enter a dish name.");
    if (!Number.isFinite(value) || value < 0 || value > 100000) return setError("Enter a price between 0 and 100000.");
    if (!d.category.trim()) return setError("Please choose a category.");
    setError("");
    onKeep({ ...d, name: d.name.trim(), description: d.description.trim(), category: d.category.trim(), price: value });
  }

  async function photo() {
    setPhotoBusy(true);
    setError("");
    try {
      const url = await pickPhoto();
      if (url) set({ image: url });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't add that photo.");
    } finally {
      setPhotoBusy(false);
    }
  }

  return (
    <Sheet visible onClose={onClose} title={existing ? "Edit dish" : "Add dish"}>
      <Field guide={G.dishName} label="Dish name" value={d.name} onChangeText={(v) => set({ name: v })} maxLength={100} />
      <Field guide={G.dishDescription} label="Description" value={d.description} onChangeText={(v) => set({ description: v })} maxLength={350} multiline />
      <Field guide={G.dishPrice} label="Price (₹)" value={price} onChangeText={setPrice} keyboardType="decimal-pad" />

      <View style={{ gap: 8 }}>
        <Text style={{ fontWeight: "600", color: colors.ink, fontSize: 13 }}>Category</Text>
        {custom ? (
          <Field
            guide={G.dishCategory}
            label="Custom category"
            value={d.category}
            onChangeText={(v) => set({ category: v })}
            maxLength={40}
            placeholder="e.g. Starters, Main Course, Drinks…"
          />
        ) : (
          <ChipRow>
            {[...known, ...suggestions].map((c) => (
              <Chip
                key={c}
                label={c}
                selected={d.category.trim().toLowerCase() === c.toLowerCase()}
                onPress={() => set({ category: c })}
              />
            ))}
          </ChipRow>
        )}
        <Button title={custom ? "Choose from list" : "+ Type custom"} variant="ghost" small onPress={() => setCustom(!custom)} />
      </View>

      <Field
        guide={G.dishAllergens}
        label="Allergens"
        value={d.allergens}
        onChangeText={(v) => set({ allergens: v })}
        maxLength={150}
        placeholder="e.g. Milk, nuts, wheat"
      />

      <View style={{ gap: 8 }}>
        <Text style={{ fontWeight: "600", color: colors.ink, fontSize: 13 }}>Spice level</Text>
        <ChipRow>
          {(["mild", "medium", "hot"] as const).map((v) => (
            <Chip key={v} label={v} selected={d.spice === v} onPress={() => set({ spice: v })} />
          ))}
        </ChipRow>
      </View>
      <View style={{ gap: 8 }}>
        <Text style={{ fontWeight: "600", color: colors.ink, fontSize: 13 }}>Taste</Text>
        <ChipRow>
          {(["savoury", "sweet", "refreshing"] as const).map((v) => (
            <Chip key={v} label={v} selected={d.taste === v} onPress={() => set({ taste: v })} />
          ))}
        </ChipRow>
      </View>

      <ToggleRow label="Vegetarian" value={d.veg} onValueChange={(v) => set({ veg: v })} />
      <ToggleRow
        label="Secret dish"
        value={d.secret}
        onValueChange={(v) => set({ secret: v })}
        hint="Hidden behind the customer's Unlock the secret button."
      />
      <ToggleRow label="Available" value={d.available} onValueChange={(v) => set({ available: v })} />

      <View style={{ gap: 8 }}>
        <Text style={{ fontWeight: "600", color: colors.ink, fontSize: 13 }}>Dish photo (optional)</Text>
        {d.image ? (
          <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
            <Image source={{ uri: d.image }} style={{ width: 84, height: 84, borderRadius: 12 }} />
            <Button title="Remove photo" variant="secondary" small onPress={() => set({ image: "" })} />
          </View>
        ) : (
          <Button
            title={guest ? "🔒 Choose photo" : "Choose photo"}
            variant="secondary"
            onPress={() => {
              if (guest) {
                onClose();
                setTimeout(() => upsell("Dish photos", "Photos make dishes sell. Register your restaurant to add photos to your menu."), 250);
              } else photo();
            }}
            loading={photoBusy}
          />
        )}
        <Muted small>Photos are shrunk automatically before saving.</Muted>
      </View>

      <ErrorText>{error}</ErrorText>
      <Button title="Keep changes" onPress={keep} />
      {existing ? (
        <Button
          title="Remove from menu"
          variant="danger"
          onPress={async () => {
            const ok = await confirm({
              title: "Remove this dish?",
              text: "It is removed from the draft. Save the menu to publish.",
              confirmLabel: "Remove",
              destructive: true,
            });
            if (ok) onRemove(d.id);
          }}
        />
      ) : null}
    </Sheet>
  );
}
