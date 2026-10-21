import FeatureGate from "@/components/FeatureGate";
import { G } from "@/lib/field-guides";
import React, { useCallback, useEffect, useState } from "react";
import { View } from "react-native";
import { Text } from "@/components/Typo";
import { useLocalSearchParams } from "expo-router";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { money, orderTime } from "@/lib/orders";
import { colors } from "@/lib/theme";
import { Badge, Button, Card, Chip, ChipRow, Empty, ErrorText, Field, H2, Loading, Muted, Row, Screen, Sheet } from "@/components/ui";

type DishItem = {
  id: string;
  name: string;
  category: string;
  currentlyAvailable: boolean;
  onCurrentMenu: boolean;
  quantitySold: number;
  ordersCount: number;
  salesValue: number;
  periodRatingsCount: number;
  periodAvgRating: number | null;
  allTimeRatingsCount: number;
  allTimeAvgRating: number;
  latestComments: { rating: number; comment: string; date: string }[];
  lastSoldAt: string | null;
};

type Winner = { winners: DishItem[]; isTie: boolean } | null;

type Data = {
  restaurantName: string;
  range: { label: string };
  dishes: DishItem[];
  summary: {
    totalDeliveredOrders: number;
    totalQuantitySold: number;
    totalSalesValue: number;
    bestSeller: Winner;
    highestValue: Winner;
    highestRated: Winner;
    unsold: { total: number; availableWithNoSales: DishItem[]; unavailable: DishItem[]; note: string };
  };
  disclaimer: string;
};

const periods: [string, string][] = [
  ["today", "Today"],
  ["yesterday", "Yesterday"],
  ["this_month", "This month"],
  ["last_month", "Last month"],
  ["custom", "Custom range"],
];

function Winner({ title, w, detail }: { title: string; w: Winner; detail: (d: DishItem) => string }) {
  return (
    <Card>
      <Muted small>{title}</Muted>
      {w ? (
        <>
          <Text style={{ fontSize: 17, fontWeight: "800", color: colors.ink }}>{w.winners.map((x) => x.name).join(" / ")}</Text>
          <Text style={{ color: colors.success, fontWeight: "700" }}>
            {detail(w.winners[0])}
            {w.isTie ? "  (Tied)" : ""}
          </Text>
        </>
      ) : (
        <Muted>Nothing recorded in this period.</Muted>
      )}
    </Card>
  );
}

function PerformanceInner() {
  const { user } = useAuth();
  const restaurant = user?.restaurantId || "";
  const params = useLocalSearchParams<{ period?: string; date?: string }>();
  const [period, setPeriod] = useState(params.date ? "custom" : params.period || "today");
  const [start, setStart] = useState(params.date || "");
  const [end, setEnd] = useState(params.date || "");
  const [data, setData] = useState<Data | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState<DishItem | null>(null);

  const load = useCallback(async () => {
    if (period === "custom" && (!start || !end)) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const q = new URLSearchParams({ restaurant, period });
      if (period === "custom") {
        q.set("start_date", start);
        q.set("end_date", end);
      }
      setData(await api<Data>(`/api/dish-performance?${q}`));
      setError("");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load performance report");
    } finally {
      setLoading(false);
    }
  }, [restaurant, period, start, end]);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <Screen refreshing={loading && !!data} onRefresh={load}>
      <Muted>Sales volume, revenue and private dish feedback from delivered table orders.</Muted>
      <ChipRow>
        {periods.map(([k, label]) => (
          <Chip key={k} label={label} selected={period === k} onPress={() => setPeriod(k)} />
        ))}
      </ChipRow>

      {period === "custom" ? (
        <Card>
          <Row>
            <View style={{ flex: 1 }}>
              <Field guide={G.dateFrom} label="From (YYYY-MM-DD)" value={start} onChangeText={setStart} placeholder="2026-10-01" autoCapitalize="none" />
            </View>
            <View style={{ flex: 1 }}>
              <Field guide={G.dateTo} label="To (YYYY-MM-DD)" value={end} onChangeText={setEnd} placeholder="2026-10-31" autoCapitalize="none" />
            </View>
          </Row>
        </Card>
      ) : null}

      <ErrorText>{error}</ErrorText>
      {loading && !data ? <Loading label="Loading report…" /> : null}

      {data ? (
        <>
          <Muted small>Showing delivered sales and ratings for: {data.range.label}</Muted>
          <Row>
            <Card style={{ flex: 1 }}>
              <Muted small>Delivered orders</Muted>
              <Text style={{ fontSize: 22, fontWeight: "800", color: colors.ink }}>{data.summary.totalDeliveredOrders}</Text>
            </Card>
            <Card style={{ flex: 1 }}>
              <Muted small>Sales value</Muted>
              <Text style={{ fontSize: 18, fontWeight: "800", color: colors.ink }}>{money(data.summary.totalSalesValue)}</Text>
            </Card>
          </Row>

          <Winner title="🏆 BEST-SELLING DISH" w={data.summary.bestSeller} detail={(d) => `${d.quantitySold} portions sold`} />
          <Winner title="💰 HIGHEST REVENUE DISH" w={data.summary.highestValue} detail={(d) => `${money(d.salesValue)} sales value`} />
          <Winner
            title="⭐ HIGHEST RATED DISH"
            w={data.summary.highestRated}
            detail={(d) => `${(d.periodAvgRating ?? d.allTimeAvgRating).toFixed(1)} / 5 (${d.periodRatingsCount || d.allTimeRatingsCount} ratings)`}
          />

          <Card>
            <Muted small>🔍 NO SALES IN THIS PERIOD</Muted>
            <Text style={{ fontSize: 17, fontWeight: "800", color: colors.ink }}>{data.summary.unsold.total} dishes</Text>
            <Muted small>{data.summary.unsold.note}</Muted>
            {data.summary.unsold.availableWithNoSales.map((d) => (
              <Text key={d.id} style={{ color: colors.ink }}>• {d.name}</Text>
            ))}
            {data.summary.unsold.unavailable.length ? (
              <>
                <Muted small>Currently sold out:</Muted>
                {data.summary.unsold.unavailable.map((d) => (
                  <Text key={d.id} style={{ color: colors.muted }}>• {d.name}</Text>
                ))}
              </>
            ) : null}
          </Card>

          <H2>All dishes</H2>
          {data.dishes.length === 0 ? <Empty title="No dishes to show." /> : null}
          {data.dishes.map((d) => (
            <Card key={d.id}>
              <Row style={{ justifyContent: "space-between", alignItems: "flex-start" }}>
                <View style={{ flex: 1 }}>
                  <Text style={{ fontWeight: "700", fontSize: 16, color: colors.ink }}>{d.name}</Text>
                  <Muted small>{d.category}</Muted>
                </View>
                {!d.onCurrentMenu ? <Badge label="REMOVED" bg={colors.dangerSoft} fg={colors.danger} /> : null}
                {d.onCurrentMenu && !d.currentlyAvailable ? <Badge label="SOLD OUT" bg={colors.warnSoft} fg={colors.warn} /> : null}
              </Row>
              <Row style={{ justifyContent: "space-between" }}>
                <Text style={{ color: colors.ink }}>{d.quantitySold} sold</Text>
                <Text style={{ color: colors.ink }}>{d.ordersCount} orders</Text>
                <Text style={{ color: colors.ink, fontWeight: "700" }}>{money(d.salesValue)}</Text>
              </Row>
              <Row style={{ justifyContent: "space-between" }}>
                <Muted small>
                  ★ {d.periodAvgRating !== null ? d.periodAvgRating.toFixed(1) : "—"} this period · {d.allTimeRatingsCount ? d.allTimeAvgRating.toFixed(1) : "—"} all time
                </Muted>
                {d.latestComments.length ? (
                  <Button title={`Feedback (${d.latestComments.length})`} variant="secondary" small onPress={() => setFeedback(d)} />
                ) : null}
              </Row>
            </Card>
          ))}
          <Muted small>{data.disclaimer}</Muted>
        </>
      ) : null}

      <Sheet visible={!!feedback} onClose={() => setFeedback(null)} title={feedback ? `${feedback.name} feedback` : ""}>
        {feedback?.latestComments.map((c, i) => (
          <Card key={i}>
            <Text style={{ color: "#d97706", fontSize: 16 }}>{"★".repeat(c.rating)}</Text>
            <Text style={{ color: colors.ink }}>{c.comment || "No written comment."}</Text>
            <Muted small>{orderTime(c.date)}</Muted>
          </Card>
        ))}
      </Sheet>
    </Screen>
  );
}

export default function Performance() {
  return (
    <FeatureGate feature="dishPerformance">
      <PerformanceInner />
    </FeatureGate>
  );
}
