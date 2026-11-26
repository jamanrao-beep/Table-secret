import FeatureGate from "@/components/FeatureGate";
import React, { useCallback, useEffect, useState } from "react";
import { View } from "react-native";
import { Text } from "@/components/Typo";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { colors } from "@/lib/theme";
import { Badge, Button, Card, Empty, ErrorText, Loading, Muted, Row, Screen } from "@/components/ui";

type Review = { id: string; rating: number; message: string; name: string; created_at: string; read_at: string | null };

function ReviewsInner() {
  const { user } = useAuth();
  const restaurant = user?.restaurantId || "";
  const [rows, setRows] = useState<Review[]>([]);
  const [loading, setLoading] = useState(true);
  const [more, setMore] = useState(false);
  const [error, setError] = useState("");
  const [marking, setMarking] = useState<string | null>(null);

  const load = useCallback(
    async (append = false, offset = 0) => {
      setLoading(true);
      setError("");
      try {
        const d = await api<{ reviews: Review[]; hasMore: boolean }>(
          `/api/reviews?restaurant=${encodeURIComponent(restaurant)}&offset=${append ? offset : 0}`
        );
        setRows((old) => (append ? [...old, ...d.reviews.filter((n) => !old.some((o) => o.id === n.id))] : d.reviews));
        setMore(d.hasMore);
      } catch (e) {
        setError(e instanceof Error ? e.message : "Could not load reviews");
      } finally {
        setLoading(false);
      }
    },
    [restaurant]
  );

  useEffect(() => {
    load();
  }, [load]);

  async function mark(id: string) {
    setMarking(id);
    setError("");
    try {
      const d = await api<{ readAt: string }>("/api/reviews", { method: "PATCH", body: { restaurant, id } });
      setRows((old) => old.map((v) => (v.id === id ? { ...v, read_at: d.readAt } : v)));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not update review");
    } finally {
      setMarking(null);
    }
  }

  return (
    <Screen refreshing={loading && rows.length > 0} onRefresh={() => load()}>
      <Muted>Private feedback, newest first.</Muted>
      <ErrorText>{error}</ErrorText>
      {loading && !rows.length ? <Loading /> : null}
      {!rows.length && !loading && !error ? (
        <Empty title="No reviews yet." text="Customers can leave a review from this restaurant's menu." />
      ) : null}

      {rows.map((r) => (
        <Card key={r.id} style={r.read_at ? undefined : { borderColor: colors.brand, borderWidth: 2 }}>
          <Row style={{ justifyContent: "space-between" }}>
            <Text style={{ color: "#d97706", fontSize: 18, letterSpacing: 2 }}>
              {"★".repeat(r.rating)}
              <Text style={{ color: "#d6c7b8" }}>{"★".repeat(5 - r.rating)}</Text>
              <Text style={{ color: colors.ink, fontSize: 14, fontWeight: "800", letterSpacing: 0 }}> {r.rating}/5</Text>
            </Text>
            {!r.read_at ? <Badge label="NEW" bg={colors.brandSoft} fg={colors.brandDark} /> : null}
          </Row>
          <Text style={{ color: colors.ink, fontSize: 15, lineHeight: 22 }}>{r.message}</Text>
          <Row style={{ justifyContent: "space-between", alignItems: "flex-end" }}>
            <View style={{ flex: 1 }}>
              <Text style={{ color: colors.ink, fontWeight: "700" }}>{r.name || "Anonymous guest"}</Text>
              <Muted small>{new Date(r.created_at).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}</Muted>
            </View>
            {r.read_at ? (
              <Muted small>Read</Muted>
            ) : (
              <Button
                title={marking === r.id ? "Updating…" : "Mark as read"}
                variant="secondary"
                small
                disabled={marking !== null}
                onPress={() => mark(r.id)}
              />
            )}
          </Row>
        </Card>
      ))}

      {more ? <Button title="Load older reviews" variant="secondary" loading={loading} onPress={() => load(true, rows.length)} /> : null}
    </Screen>
  );
}

export default function Reviews() {
  return (
    <FeatureGate feature="reviews">
      <ReviewsInner />
    </FeatureGate>
  );
}
