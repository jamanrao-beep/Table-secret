import FeatureGate from "@/components/FeatureGate";
import React, { useCallback, useState } from "react";
import { View } from "react-native";
import { Text } from "@/components/Typo";
import { useFocusEffect } from "expo-router";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { indiaDate, money } from "@/lib/orders";
import { colors } from "@/lib/theme";
import { Button, Card, Empty, ErrorText, H2, Loading, Muted, Row, Screen } from "@/components/ui";

type Report = { month: string; orders: number; revenue: number; days: { day: string; orders: number; revenue: number }[] };

function shiftMonth(month: string, delta: number) {
  const [y, m] = month.split("-").map(Number);
  const d = new Date(Date.UTC(y, m - 1 + delta, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}

function SalesInner() {
  const { user } = useAuth();
  const restaurant = user?.restaurantId || "";
  const current = indiaDate().slice(0, 7);
  const [month, setMonth] = useState(current);
  const [data, setData] = useState<Report | null>(null);
  const [error, setError] = useState("");
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      const d = await api<Report>(`/api/sales?restaurant=${encodeURIComponent(restaurant)}&month=${month}`);
      setData(d);
      setError("");
    } catch (e) {
      setData(null);
      setError(e instanceof Error ? e.message : "Unable to load report");
    } finally {
      setRefreshing(false);
    }
  }, [restaurant, month]);

  useFocusEffect(
    useCallback(() => {
      setData(null);
      load();
      const t = setInterval(load, 15000);
      return () => clearInterval(t);
    }, [load])
  );

  const max = Math.max(1, ...(data?.days.map((d) => d.revenue) || [0]));

  return (
    <Screen
      refreshing={refreshing}
      onRefresh={() => {
        setRefreshing(true);
        load();
      }}
    >
      <Row style={{ justifyContent: "space-between" }}>
        <Button title="◀" variant="secondary" small onPress={() => setMonth(shiftMonth(month, -1))} />
        <Text style={{ fontWeight: "800", fontSize: 17, color: colors.ink }}>{month}</Text>
        <Button title="▶" variant="secondary" small disabled={month >= "2100-12"} onPress={() => setMonth(shiftMonth(month, 1))} />
      </Row>
      {month !== current ? <Button title="Current month" variant="ghost" small onPress={() => setMonth(current)} /> : null}

      <Muted small>Delivered orders, grouped by delivery date in India time.</Muted>
      <ErrorText>{error}</ErrorText>
      {!data && !error ? <Loading label="Loading report…" /> : null}

      {data ? (
        <>
          <Row>
            <Card style={{ flex: 1 }}>
              <Muted small>Delivered orders</Muted>
              <Text style={{ fontSize: 26, fontWeight: "800", color: colors.ink }}>{data.orders}</Text>
            </Card>
            <Card style={{ flex: 1 }}>
              <Muted small>Sales value</Muted>
              <Text style={{ fontSize: 22, fontWeight: "800", color: colors.ink }}>{money(data.revenue)}</Text>
            </Card>
          </Row>
          <Muted small>
            This is the menu value of delivered orders, not verified payment collections or profit. Pending and cancelled orders are excluded.
          </Muted>

          <Card>
            <View style={{ flexDirection: "row", alignItems: "flex-end", height: 140, gap: 2 }}>
              {data.days.map((d) => (
                <View key={d.day} style={{ flex: 1, justifyContent: "flex-end", height: "100%" }}>
                  <View
                    style={{
                      height: `${(d.revenue / max) * 100}%`,
                      minHeight: d.revenue > 0 ? 3 : 0,
                      backgroundColor: colors.brand,
                      borderRadius: 2,
                    }}
                  />
                </View>
              ))}
            </View>
            <Row style={{ justifyContent: "space-between" }}>
              <Muted small>1</Muted>
              <Muted small>{Number(data.days[data.days.length - 1]?.day.slice(-2) || 0)}</Muted>
            </Row>
          </Card>

          {data.orders === 0 ? <Empty title="No delivered orders in this month yet." /> : null}

          <H2>Daily figures</H2>
          <Card style={{ padding: 0, gap: 0 }}>
            {data.days.map((d, i) => (
              <Row
                key={d.day}
                style={{
                  justifyContent: "space-between",
                  padding: 12,
                  borderTopWidth: i ? 1 : 0,
                  borderTopColor: colors.line,
                }}
              >
                <Text style={{ color: colors.ink, flex: 1 }}>{d.day}</Text>
                <Text style={{ color: colors.muted, width: 70, textAlign: "right" }}>{d.orders} orders</Text>
                <Text style={{ color: colors.ink, fontWeight: "700", width: 100, textAlign: "right" }}>{money(d.revenue)}</Text>
              </Row>
            ))}
          </Card>
        </>
      ) : null}
    </Screen>
  );
}

export default function Sales() {
  return (
    <FeatureGate feature="sales">
      <SalesInner />
    </FeatureGate>
  );
}
