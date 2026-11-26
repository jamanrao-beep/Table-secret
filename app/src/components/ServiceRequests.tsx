import React, { useCallback, useRef, useState } from "react";
import { View } from "react-native";
import { Text } from "@/components/Typo";
import * as Haptics from "expo-haptics";
import { useFocusEffect } from "expo-router";
import { api } from "@/lib/api";
import { POLL_MS } from "@/lib/config";
import { poll } from "@/lib/poller";
import { colors } from "@/lib/theme";
import { Button, Card, Row } from "./ui";

type Req = { id: string; table_label: string; kind: "waiter" | "bill"; created_at: string };

// Customers tap "Call waiter" or "Ask for the bill" on the menu; staff see it here.
export default function ServiceRequests({ restaurant }: { restaurant: string }) {
  const [rows, setRows] = useState<Req[]>([]);
  const seen = useRef<Set<string> | null>(null);
  const sig = useRef("");

  const load = useCallback(async (): Promise<boolean> => {
    try {
      const d = await api<{ requests: Req[] }>(`/api/service-requests?restaurant=${encodeURIComponent(restaurant)}`);
      const list = d.requests || [];
      const now = JSON.stringify(list.map((r) => r.id));
      const changed = now !== sig.current;
      sig.current = now;
      if (seen.current && list.some((r) => !seen.current!.has(r.id))) {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => {});
      }
      seen.current = new Set(list.map((r) => r.id));
      setRows(list);
      return changed;
    } catch {
      // Orders still work if this fails; it will retry on the next refresh.
      return true;
    }
  }, [restaurant]);

  useFocusEffect(
    useCallback(() => {
      seen.current = null;
      sig.current = "";
      load();
      return poll(load, { base: POLL_MS });
    }, [load])
  );

  async function done(id: string) {
    setRows((r) => r.filter((x) => x.id !== id));
    try {
      await api("/api/service-requests", { method: "PATCH", body: { restaurant, id } });
    } catch {}
    load();
  }

  if (!rows.length) return null;
  return (
    <Card style={{ backgroundColor: "#fff6ea", borderColor: "#e7c9a6" }}>
      <Text style={{ fontWeight: "800", color: colors.ink, fontSize: 15 }}>Table requests ({rows.length})</Text>
      {rows.map((r) => (
        <Row
          key={r.id}
          style={{
            justifyContent: "space-between",
            backgroundColor: "#fff",
            borderRadius: 12,
            padding: 12,
            borderLeftWidth: 4,
            borderLeftColor: r.kind === "bill" ? "#8a5a1f" : colors.brand,
          }}
        >
          <View style={{ flex: 1 }}>
            <Text style={{ color: colors.ink, fontWeight: "700" }}>Table {r.table_label}</Text>
            <Text style={{ color: colors.muted }}>{r.kind === "bill" ? "Wants the bill" : "Needs a waiter"}</Text>
          </View>
          <Button title="Done" small onPress={() => done(r.id)} />
        </Row>
      ))}
    </Card>
  );
}
