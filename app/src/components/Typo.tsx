import React from "react";
import { StyleSheet, Text as RNText, TextInput as RNTextInput, type TextInputProps, type TextProps } from "react-native";

// One place decides the typeface. Manrope for everything you read, in three weights. Michroma only for the wordmark
// and a single hero heading per screen, and only where a style asks for it with fontFamily: "display".
export const fonts = {
  regular: "Manrope_400Regular",
  medium: "Manrope_500Medium",
  semibold: "Manrope_600SemiBold",
  display: "Michroma_400Regular",
};

export function fontFor(style: any) {
  const f = StyleSheet.flatten(style) || {};
  if (f.fontFamily === "display") {
    return { fontFamily: fonts.display, fontWeight: "normal" as const, letterSpacing: f.letterSpacing ?? 0.4 };
  }
  const w = parseInt(String(f.fontWeight || "400"), 10) || (f.fontWeight === "bold" ? 700 : 400);
  return {
    fontFamily: w >= 600 ? fonts.semibold : w >= 500 ? fonts.medium : fonts.regular,
    fontWeight: "normal" as const,
    // Numbers line up in columns, so prices and counts never jitter.
    fontVariant: ["tabular-nums" as const],
  };
}

export const Text = React.forwardRef<React.ComponentRef<typeof RNText>, TextProps>(function Text({ style, ...rest }, ref) {
  return <RNText ref={ref} {...rest} style={[style, fontFor(style)]} />;
});

export const TextInput = React.forwardRef<React.ComponentRef<typeof RNTextInput>, TextInputProps>(function TextInput({ style, ...rest }, ref) {
  return <RNTextInput ref={ref} {...rest} style={[style, { fontFamily: fonts.regular }]} />;
});
