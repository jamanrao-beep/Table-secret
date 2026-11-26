import React from "react";
import { ActivityIndicator, Animated, KeyboardAvoidingView, Modal, Platform, Pressable, RefreshControl, ScrollView, StyleProp, Switch, TextInputProps, useWindowDimensions, View, ViewStyle } from "react-native";
import { Text, TextInput } from "@/components/Typo";
import { SafeAreaView } from "react-native-safe-area-context";
import { colors, radius, space } from "@/lib/theme";
import { Ionicons } from "@expo/vector-icons";
import { useGuideSpace, useMira } from "./Guide";
import MiraTip from "./MiraTip";
import type { FieldGuide } from "@/lib/field-guides";

export function Screen({
  children,
  scroll = true,
  refreshing,
  onRefresh,
  edges = ["bottom"],
  padded = true,
  footer,
}: {
  children: React.ReactNode;
  scroll?: boolean;
  refreshing?: boolean;
  onRefresh?: () => void;
  edges?: ("top" | "bottom")[];
  padded?: boolean;
  footer?: React.ReactNode;
}) {
  const guideSpace = useGuideSpace();
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.cream }} edges={edges}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        {scroll ? (
          <ScrollView
            contentContainerStyle={{ padding: padded ? space.lg : 0, paddingBottom: 40 + guideSpace, gap: space.md }}
            keyboardShouldPersistTaps="handled"
            refreshControl={
              onRefresh ? (
                <RefreshControl refreshing={!!refreshing} onRefresh={onRefresh} tintColor={colors.brand} colors={[colors.brand]} />
              ) : undefined
            }
          >
            {children}
          </ScrollView>
        ) : (
          <View style={{ flex: 1 }}>{children}</View>
        )}
        {footer ? (
          <View style={{ padding: 16, paddingTop: 12, gap: 8, backgroundColor: "#fff", borderTopWidth: 1, borderTopColor: colors.line }}>{footer}</View>
        ) : null}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

export function Card({ children, style }: { children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  return (
    <View
      style={[
        {
          backgroundColor: colors.card,
          borderRadius: radius.lg,
          borderWidth: 1,
          borderColor: colors.line,
          padding: space.lg,
          gap: space.sm,
          shadowColor: "#1c1917",
          shadowOpacity: 0.05,
          shadowRadius: 8,
          shadowOffset: { width: 0, height: 2 },
          elevation: 1,
        },
        style,
      ]}
    >
      {children}
    </View>
  );
}

export function H1({ children }: { children: React.ReactNode }) {
  return <Text style={{ fontSize: 24, fontWeight: "800", color: colors.ink }}>{children}</Text>;
}
export function H2({ children }: { children: React.ReactNode }) {
  return <Text style={{ fontSize: 18, fontWeight: "700", color: colors.ink }}>{children}</Text>;
}
export function Muted({ children, small }: { children: React.ReactNode; small?: boolean }) {
  return <Text style={{ color: colors.muted, fontSize: small ? 12 : 14, lineHeight: small ? 17 : 20 }}>{children}</Text>;
}
export function Body({ children, bold }: { children: React.ReactNode; bold?: boolean }) {
  return <Text style={{ color: colors.ink, fontSize: 15, fontWeight: bold ? "700" : "400" }}>{children}</Text>;
}

export function Button({
  title,
  onPress,
  variant = "primary",
  disabled,
  loading,
  small,
  style,
}: {
  title: string;
  onPress: () => void;
  variant?: "primary" | "secondary" | "danger" | "ghost" | "outline";
  disabled?: boolean;
  loading?: boolean;
  small?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const bg =
    variant === "primary" ? colors.brand : variant === "danger" ? colors.danger : variant === "secondary" ? "#fff" : "transparent";
  const fg = variant === "primary" || variant === "danger" || variant === "outline" ? "#fff" : variant === "ghost" ? colors.brandDark : colors.ink;
  const off = disabled || loading;
  const scale = React.useRef(new Animated.Value(1)).current;
  const press = (to: number) => Animated.spring(scale, { toValue: to, friction: 6, tension: 220, useNativeDriver: true }).start();
  return (
    <Animated.View style={[{ transform: [{ scale }] }, style && (style as any).flex ? { flex: (style as any).flex } : null]}>
    <Pressable
      accessibilityRole="button"
      onPress={off ? undefined : onPress}
      onPressIn={() => !off && press(0.96)}
      onPressOut={() => press(1)}
      style={({ pressed }) => [
        {
          backgroundColor: bg,
          borderRadius: radius.md,
          borderWidth: variant === "secondary" ? 1 : variant === "outline" ? 2 : 0,
          borderColor: variant === "outline" ? "#fff" : colors.line,
          minHeight: small ? 44 : 48,
          paddingHorizontal: small ? 14 : 18,
          alignItems: "center",
          justifyContent: "center",
          flexDirection: "row",
          gap: 8,
          opacity: off ? 0.5 : pressed ? 0.9 : 1,
        },
        style,
      ]}
    >
      {loading ? <ActivityIndicator color={fg} size="small" /> : null}
      <Text style={{ color: fg, fontWeight: "700", fontSize: small ? 13 : 15 }}>{title}</Text>
    </Pressable>
    </Animated.View>
  );
}

export function Chip({
  label,
  selected,
  onPress,
}: {
  label: string;
  selected?: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: !!selected }}
      style={{
        paddingHorizontal: 16,
        minHeight: 44,
        justifyContent: "center",
        borderRadius: radius.pill,
        borderWidth: 1,
        borderColor: selected ? colors.brand : colors.line,
        backgroundColor: selected ? colors.brand : "#fff",
      }}
    >
      <Text style={{ color: selected ? "#fff" : colors.ink, fontWeight: "600", fontSize: 13 }}>{label}</Text>
    </Pressable>
  );
}

export function ChipRow({ children }: { children: React.ReactNode }) {
  return <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>{children}</View>;
}

export function Badge({ label, bg, fg }: { label: string; bg: string; fg: string }) {
  return (
    <View style={{ backgroundColor: bg, paddingHorizontal: 10, paddingVertical: 4, borderRadius: radius.pill }}>
      <Text style={{ color: fg, fontWeight: "600", fontSize: 12, letterSpacing: 0.3 }}>{label}</Text>
    </View>
  );
}

export type InputRef = React.ComponentRef<typeof TextInput>;

export const Field = React.forwardRef<InputRef, TextInputProps & { label: string; hint?: string; guide?: FieldGuide; right?: React.ReactNode }>(function Field(
  { label, hint, guide, right, ...props },
  ref
) {
  const [focused, setFocused] = React.useState(false);
  const mira = useMira();
  return (
    <View style={{ gap: 6 }}>
      <Text style={{ color: colors.ink, fontWeight: "600", fontSize: 14 }}>{label}</Text>
      {guide && focused ? <MiraTip guide={guide} /> : null}
      <View style={{ justifyContent: "center" }}>
      <TextInput
        ref={ref}
        placeholderTextColor={colors.placeholder}
        {...props}
        onFocus={(e) => {
          setFocused(true);
          mira.quiet();
          props.onFocus?.(e);
        }}
        onBlur={(e) => {
          setFocused(false);
          props.onBlur?.(e);
        }}
        style={[
          {
            backgroundColor: "#fff",
            borderWidth: 1,
            borderColor: colors.line,
            borderRadius: radius.md,
            paddingHorizontal: 14,
            paddingVertical: props.multiline ? 12 : 0,
            minHeight: props.multiline ? 90 : 48,
            fontSize: 16,
            color: colors.ink,
            textAlignVertical: props.multiline ? "top" : "center",
          },
          right ? { paddingRight: 52 } : null,
          props.style,
        ]}
      />
      {right ? <View style={{ position: "absolute", right: 2, top: 0, bottom: 0, justifyContent: "center" }}>{right}</View> : null}
      </View>
      {hint ? <Muted small>{hint}</Muted> : null}
    </View>
  );
});

// A password box with an eye inside it: tap it to see what you typed, tap again to hide it.
export const PasswordField = React.forwardRef<InputRef, Omit<React.ComponentProps<typeof Field>, "secureTextEntry" | "right">>(function PasswordField(props, ref) {
  const [show, setShow] = React.useState(false);
  return (
    <Field
      ref={ref}
      autoCapitalize="none"
      autoCorrect={false}
      {...props}
      secureTextEntry={!show}
      right={
        <Pressable
          onPress={() => setShow((v) => !v)}
          accessibilityRole="button"
          accessibilityLabel={show ? "Hide password" : "Show password"}
          hitSlop={6}
          style={{ width: 46, height: 46, alignItems: "center", justifyContent: "center" }}
        >
          <Ionicons name={show ? "eye-off-outline" : "eye-outline"} size={22} color={colors.muted} />
        </Pressable>
      }
    />
  );
});

export function ToggleRow({
  label,
  value,
  onValueChange,
  disabled,
  hint,
}: {
  label: string;
  value: boolean;
  onValueChange: (v: boolean) => void;
  disabled?: boolean;
  hint?: string;
}) {
  // The whole row is the button, so the tap target is the full width and at least 48px tall, not the 40px switch.
  return (
    <Pressable
      onPress={() => !disabled && onValueChange(!value)}
      accessibilityRole="switch"
      accessibilityState={{ checked: value, disabled: !!disabled }}
      accessibilityLabel={label}
      style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12, minHeight: 48, opacity: disabled ? 0.5 : 1 }}
    >
      <View style={{ flex: 1 }}>
        <Text style={{ color: colors.ink, fontSize: 15, fontWeight: "600" }}>{label}</Text>
        {hint ? <Muted small>{hint}</Muted> : null}
      </View>
      <View pointerEvents="none" style={{ minWidth: 56, minHeight: 44, alignItems: "flex-end", justifyContent: "center" }}>
        <Switch value={value} disabled={disabled} trackColor={{ false: "#d6d3d1", true: colors.brand }} thumbColor="#fff" />
      </View>
    </Pressable>
  );
}

export function ErrorText({ children }: { children?: React.ReactNode }) {
  if (!children) return null;
  return (
    <View style={{ backgroundColor: colors.dangerSoft, borderRadius: radius.md, padding: 12 }}>
      <Text style={{ color: colors.danger, fontSize: 14 }}>{children}</Text>
    </View>
  );
}

export function Empty({ title, text }: { title: string; text?: string }) {
  return (
    <View style={{ alignItems: "center", padding: 32, gap: 6 }}>
      <Text style={{ fontSize: 17, fontWeight: "700", color: colors.ink, textAlign: "center" }}>{title}</Text>
      {text ? <Muted>{text}</Muted> : null}
    </View>
  );
}

export function Loading({ label }: { label?: string }) {
  return (
    <View style={{ padding: 24, alignItems: "center", gap: 8 }}>
      <ActivityIndicator color={colors.brand} />
      {label ? <Muted>{label}</Muted> : null}
    </View>
  );
}

export function Sheet({
  visible,
  onClose,
  title,
  children,
}: {
  visible: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
}) {
  const { height } = useWindowDimensions();
  const slide = React.useRef(new Animated.Value(0)).current;
  React.useEffect(() => {
    if (visible) {
      slide.setValue(0);
      Animated.spring(slide, { toValue: 1, friction: 9, tension: 70, useNativeDriver: true }).start();
    }
  }, [visible, slide]);
  return (
    <Modal visible={visible} animationType="none" transparent onRequestClose={onClose}>
      <Animated.View style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.45)", justifyContent: "flex-end", opacity: slide }}>
        <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined}>
          <Animated.View
            style={{
              transform: [{ translateY: slide.interpolate({ inputRange: [0, 1], outputRange: [Math.round(height * 0.4), 0] }) }],
              backgroundColor: colors.cream,
              borderTopLeftRadius: 24,
              borderTopRightRadius: 24,
              maxHeight: Math.round(height * 0.9),
            }}
          >
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "space-between",
                padding: space.lg,
                borderBottomWidth: 1,
                borderBottomColor: colors.line,
              }}
            >
              <Text style={{ fontSize: 18, fontWeight: "800", color: colors.ink, flex: 1 }}>{title}</Text>
              <Pressable onPress={onClose} hitSlop={12}>
                <Text style={{ color: colors.brandDark, fontWeight: "700" }}>Close</Text>
              </Pressable>
            </View>
            <ScrollView
              style={{ flexShrink: 1 }}
              contentContainerStyle={{ padding: space.lg, gap: space.md, paddingBottom: 40 }}
              keyboardShouldPersistTaps="handled"
            >
              {children}
            </ScrollView>
          </Animated.View>
        </KeyboardAvoidingView>
      </Animated.View>
    </Modal>
  );
}

export function Row({ children, style }: { children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[{ flexDirection: "row", alignItems: "center", gap: space.sm }, style]}>{children}</View>;
}


// A 44px round icon button. Every tappable thing in the app is at least this big.
export function IconButton({ name, label, onPress, active }: { name: keyof typeof Ionicons.glyphMap; label: string; onPress: () => void; active?: boolean }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => ({ width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center", backgroundColor: pressed ? colors.line : "transparent" })}
    >
      <Ionicons name={name} size={22} color={active ? colors.brand : colors.ink} />
    </Pressable>
  );
}

// Tabs that double as filters, with a live count on each. 44px tall.
export function Segmented({ items, value, onChange }: { items: { key: string; label: string; count?: number }[]; value: string; onChange: (key: string) => void }) {
  return (
    <View style={{ flexDirection: "row", backgroundColor: "#EFEDEA", borderRadius: 14, padding: 4, gap: 4 }} accessibilityRole="tablist">
      {items.map((it) => {
        const on = it.key === value;
        return (
          <Pressable
            key={it.key}
            onPress={() => onChange(it.key)}
            accessibilityRole="tab"
            accessibilityState={{ selected: on }}
            style={{
              flex: 1,
              minHeight: 44,
              borderRadius: 11,
              alignItems: "center",
              justifyContent: "center",
              flexDirection: "row",
              gap: 6,
              backgroundColor: on ? "#fff" : "transparent",
              shadowColor: "#1c1917",
              shadowOpacity: on ? 0.08 : 0,
              shadowRadius: 4,
              shadowOffset: { width: 0, height: 1 },
              elevation: on ? 1 : 0,
            }}
          >
            <Text style={{ fontSize: 14, fontWeight: "600", color: on ? colors.ink : colors.muted }}>{it.label}</Text>
            {typeof it.count === "number" ? (
              <View style={{ minWidth: 22, paddingHorizontal: 6, height: 22, borderRadius: 11, alignItems: "center", justifyContent: "center", backgroundColor: on ? colors.brand : "#E0DDD8" }}>
                <Text style={{ fontSize: 12, fontWeight: "600", color: on ? "#fff" : colors.ink }}>{it.count}</Text>
              </View>
            ) : null}
          </Pressable>
        );
      })}
    </View>
  );
}

// A full-width 56px row for menus and option sheets.
export function MenuRow({ label, hint, checked, onPress }: { label: string; hint?: string; checked?: boolean; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: !!checked }}
      style={({ pressed }) => ({ minHeight: 56, flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 4, backgroundColor: pressed ? colors.brandSoft : "transparent", borderRadius: 12 })}
    >
      <View style={{ flex: 1 }}>
        <Text style={{ fontSize: 16, fontWeight: "600", color: colors.ink }}>{label}</Text>
        {hint ? <Text style={{ fontSize: 13, color: colors.muted }}>{hint}</Text> : null}
      </View>
      {checked ? <Ionicons name="checkmark" size={22} color={colors.brand} /> : null}
    </Pressable>
  );
}
