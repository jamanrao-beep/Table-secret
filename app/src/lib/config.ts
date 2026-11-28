import Constants from "expo-constants";

// The live Table Secret backend (the same one the website uses).
// Override while testing with: EXPO_PUBLIC_API_URL=http://192.168.x.x:3000 npx expo start
export const API_URL: string = (
  process.env.EXPO_PUBLIC_API_URL ||
  (Constants.expoConfig?.extra as { apiUrl?: string } | undefined)?.apiUrl ||
  "https://tsapi.crmbkd.com"
).replace(/\/+$/, "");

export const POLL_MS = 8000;
