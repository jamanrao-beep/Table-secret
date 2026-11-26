import { View } from "react-native";
import { colors } from "@/lib/theme";

// The gate in _layout.tsx redirects to the right screen once the session is known.
export default function Index() {
  return <View style={{ flex: 1, backgroundColor: colors.cream }} />;
}
