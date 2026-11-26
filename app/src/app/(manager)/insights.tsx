import FeatureGate from "@/components/FeatureGate";
import React, { useCallback, useEffect, useState } from "react";
import { View } from "react-native";
import { Text } from "@/components/Typo";
import { useRouter } from "expo-router";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { colors } from "@/lib/theme";
import { Badge, Button, Card, Empty, ErrorText, Loading, Muted, Row, Screen } from "@/components/ui";

type Insight = {
  id: string;
  date: string;
  best_seller_name: string | null;
  best_seller_qty: number;
  top_rated_name: string | null;
  top_rated_score: number | null;
  top_rated_count: number;
  zero_sales_count: number;
  zero_sales_dishes: string[];
  summary_text: string;
  is_read: boolean;
};

function InsightsInner() {
  const { user } = useAuth();
  const router = useRouter();
  const restaurant = user?.restaurantId || "";
  const [rows, setRows] = useState<Insight[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [note, setNote] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const d = await api<{ notifications: Insight[]; generatorNote?: string }>(`/api/dish-insights?restaurant=${encodeURIComponent(restaurant)}`);
      setRows(d.notifications || []);
      setNote(d.generatorNote || "");
      setError("");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load insights");
    } finally {
      setLoading(false);
    }
  }, [restaurant]);

  useEffect(() => {
    load();
  }, [load]);

  async function markRead(id: string) {
    setRows((r) => r.map((n) => (n.id === id ? { ...n, is_read: true } : n)));
    try {
      await api("/api/dish-insights", { method: "POST", body: { action: "mark_read", notificationId: id } });
    } catch {
      load();
    }
  }

  const unread = rows.filter((n) => !n.is_read).length;

  return (
    <Screen refreshing={loading && rows.length > 0} onRefresh={load}>
      <Row style={{ justifyContent: "space-between" }}>
        <Muted>Daily dish recaps, calculated at midnight India time.</Muted>
        {unread ? <Badge label={`${unread} unread`} bg={colors.brand} fg="#fff" /> : null}
      </Row>
      {note ? <Muted small>{note}</Muted> : null}
      <ErrorText>{error}</ErrorText>
      {loading && !rows.length ? <Loading /> : null}
      {!loading && !rows.length && !error ? (
        <Empty title="No daily summaries yet." text="Summaries are generated after each day ends in India time." />
      ) : null}

      {rows.map((n) => (
        <Card key={n.id} style={n.is_read ? undefined : { borderColor: colors.brand, borderWidth: 2 }}>
          <Row style={{ justifyContent: "space-between" }}>
            <Text style={{ fontWeight: "800", color: colors.ink }}>{n.date}</Text>
            {!n.is_read ? <Badge label="NEW" bg={colors.brandSoft} fg={colors.brandDark} /> : null}
          </Row>
          <Text style={{ color: colors.ink, lineHeight: 21 }}>{n.summary_text}</Text>
          {n.best_seller_name ? (
            <Text style={{ color: colors.ink }}>🏆 {n.best_seller_name} ({n.best_seller_qty} sold)</Text>
          ) : null}
          {n.top_rated_name ? (
            <Text style={{ color: colors.ink }}>
              ⭐ {n.top_rated_name} ({n.top_rated_score?.toFixed(1)} from {n.top_rated_count})
            </Text>
          ) : null}
          {n.zero_sales_count ? (
            <Muted small>No sales: {n.zero_sales_dishes.slice(0, 6).join(", ")}</Muted>
          ) : null}
          <Row>
            <View style={{ flex: 1 }}>
              <Button
                title="Open full report"
                variant="secondary"
                small
                onPress={() => router.push({ pathname: "/(manager)/performance", params: { date: n.date } })}
              />
            </View>
            {!n.is_read ? <Button title="Mark read" small onPress={() => markRead(n.id)} /> : null}
          </Row>
        </Card>
      ))}
    </Screen>
  );
}

export default function Insights() {
  return (
    <FeatureGate feature="dishInsights">
      <InsightsInner />
    </FeatureGate>
  );
}
