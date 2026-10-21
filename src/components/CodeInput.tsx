import React, { useEffect, useRef } from "react";
import { Animated, Pressable, View } from "react-native";
import { Text, TextInput } from "@/components/Typo";
import { colors } from "@/lib/theme";

function Box({ char, active }: { char: string; active: boolean }) {
  const pop = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    if (!char) return;
    pop.setValue(0.7);
    Animated.spring(pop, { toValue: 1, friction: 4, tension: 160, useNativeDriver: true }).start();
  }, [char, pop]);
  return (
    <Animated.View
      style={{
        flex: 1,
        height: 58,
        borderRadius: 14,
        borderWidth: 2,
        borderColor: active ? colors.brand : char ? colors.brandLine : colors.line,
        backgroundColor: char ? colors.brandSoft : "#fff",
        alignItems: "center",
        justifyContent: "center",
        transform: [{ scale: pop }],
      }}
    >
      <Text style={{ fontSize: 26, fontWeight: "800", color: colors.ink }}>{char}</Text>
    </Animated.View>
  );
}

// Six boxes that fill in as you type the emailed code.
export default function CodeInput({ value, onChange, onComplete }: { value: string; onChange: (v: string) => void; onComplete?: (v: string) => void }) {
  const ref = useRef<React.ComponentRef<typeof TextInput>>(null);
  return (
    <Pressable onPress={() => ref.current?.focus()} style={{ gap: 10 }}>
      <View style={{ flexDirection: "row", gap: 8 }}>
        {Array.from({ length: 6 }, (_, i) => (
          <Box key={i} char={value[i] || ""} active={value.length === i} />
        ))}
      </View>
      <TextInput
        ref={ref}
        value={value}
        onChangeText={(t) => {
          const v = t.replace(/\D/g, "").slice(0, 6);
          onChange(v);
          if (v.length === 6) onComplete?.(v);
        }}
        keyboardType="number-pad"
        textContentType="oneTimeCode"
        autoComplete="one-time-code"
        maxLength={6}
        autoFocus
        accessibilityLabel="Verification code"
        style={{ position: "absolute", opacity: 0.02, height: 58, width: "100%" }}
      />
    </Pressable>
  );
}
