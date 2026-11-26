import React, { useCallback, useEffect, useRef, useState } from "react";
import { G } from "@/lib/field-guides";
import { View } from "react-native";
import { Text } from "@/components/Typo";
import * as Haptics from "expo-haptics";
import { useFocusEffect } from "expo-router";
import { api, ApiError } from "@/lib/api";
import { POLL_MS } from "@/lib/config";
import { poll } from "@/lib/poller";
import {
  actionLabels,
  indiaDate,
  money,
  orderTime,
  shortId,
  transitions,
  type OrderStatus,
  type StoredOrder,
} from "@/lib/orders";
import { colors, statusStyle } from "@/lib/theme";
import { Badge, Button, Card, Chip, Empty, ErrorText, Field, IconButton, Loading, MenuRow, Muted, Row, Screen, Segmented, Sheet } from "./ui";
import ServiceRequests from "./ServiceRequests";
import { FadeIn, Pulse } from "./motion";
import { TourTarget } from "./Tour";
import { useToast } from "@/lib/toast";
import { useAppConfig } from "@/lib/app-config";

type Summary = { new: number; accepted: number; preparing: number; served: number; cancelled: number };
const emptySummary: Summary = { new: 0, accepted: 0, preparing: 0, served: 0, cancelled: 0 };

type Segment = "new" | "progress" | "done" | "cancelled";
const statusFor: Record<Segment, string> = { new: "new", progress: "accepted,preparing", done: "served", cancelled: "cancelled" };
const emptyTitle: Record<Segment, string> = { new: "No new orders.", progress: "Nothing in progress.", done: "No delivered orders yet.", cancelled: "No cancelled orders." };

function shiftDay(day: string, delta: number) {
  const d = new Date(day + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() + delta);
  return d.toISOString().slice(0, 10);
}

export default function OrdersPanel({
  restaurant,
  canManage,
}: {
  restaurant: string;
  canManage: boolean;
}) {
  const toast = useToast();
  const { restaurant: controls } = useAppConfig();
  const canCancel = canManage || controls.waiter.cancelOrders;
  const canSeeHistory = canManage || controls.waiter.orderHistory;
  const [view, setView] = useState("today");
  const [historyDate, setHistoryDate] = useState(indiaDate());
  const [search, setSearch] = useState("");
  const [segment, setSegment] = useState<Segment>("new");
  const [searchOpen, setSearchOpen] = useState(false);
  const [more, setMore] = useState(false);
  const [menuOrder, setMenuOrder] = useState<StoredOrder | null>(null);
  const statusParam = statusFor[segment];
  const chooseView = (k: string) => {
    setOrders([]);
    setView(k);
    setSegment(k === "history" ? "done" : "new");
  };
  const [dSearch, setDSearch] = useState("");
  useEffect(() => {
    const t = setTimeout(() => {
      setDSearch(search);
    }, 400);
    return () => clearTimeout(t);
  }, [search]);
  const [orders, setOrders] = useState<StoredOrder[]>([]);
  const [hasMore, setHasMore] = useState(false);
  const [summary, setSummary] = useState<Summary>(emptySummary);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [live, setLive] = useState(true);
  const [lastAt, setLastAt] = useState("");
  const [alertsOn, setAlertsOn] = useState(true);
  const [deliver, setDeliver] = useState<StoredOrder | null>(null);
  const [cancel, setCancel] = useState<StoredOrder | null>(null);
  const [reason, setReason] = useState("");
  const [reasonError, setReasonError] = useState("");

  const version = useRef(0);
  const seen = useRef<Set<string>>(new Set());
  const sig = useRef("");
  const first = useRef(true);
  const alertsRef = useRef(true);
  const ordersRef = useRef<StoredOrder[]>([]);
  ordersRef.current = orders;
  alertsRef.current = alertsOn;

  const load = useCallback(
    async (append = false, quiet = false): Promise<boolean> => {
      const v = ++version.current;
      if (!quiet) append ? setRefreshing(true) : setLoading(true);
      try {
        const q = new URLSearchParams({
          restaurant,
          view,
          offset: String(append ? ordersRef.current.length : 0),
        });
        if (canManage) q.set("scope", "manage");
        if (view === "history" && historyDate) q.set("date", historyDate);
        q.set("status", statusParam);
        if (dSearch.trim()) q.set("search", dSearch.trim());

        const d = await api<{ orders: StoredOrder[]; hasMore: boolean; summary?: Summary }>(`/api/orders?${q}`);
        if (v !== version.current) return true;
        const now = JSON.stringify([d.orders.map((o) => [o.id, o.status]), d.summary, d.hasMore]);
        const changed = append || now !== sig.current;
        sig.current = now;

        if (alertsRef.current && !first.current && d.orders.some((o) => o.status === "new" && !seen.current.has(o.id))) {
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => {});
        }
        d.orders.forEach((o) => seen.current.add(o.id));
        first.current = false;

        setOrders((prev) => {
          if (!append) return JSON.stringify(prev) === JSON.stringify(d.orders) ? prev : d.orders;
          const map = new Map(prev.map((o) => [o.id, o]));
          d.orders.forEach((o) => map.set(o.id, o));
          return Array.from(map.values());
        });
        if (d.summary) setSummary(d.summary);
        setHasMore(!!d.hasMore);
        setLive(true);
        setLastAt(new Date().toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" }));
        setError("");
        return changed;
      } catch (e) {
        if (v === version.current) {
          setLive(false);
          setError(e instanceof Error ? e.message : "Couldn’t load orders");
        }
        return true;
      } finally {
        if (v === version.current) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    },
    [restaurant, view, historyDate, statusParam, dSearch, canManage]
  );

  // Check every few seconds while this screen is showing and the app is open. When nothing is happening it checks
  // less often, and it checks straight away when something changes or the app comes back.
  useFocusEffect(
    useCallback(() => {
      first.current = true;
      sig.current = "";
      load(false, false);
      const stop = poll(() => load(false, true), { base: POLL_MS });
      return () => {
        version.current++;
        stop();
      };
    }, [load])
  );

  async function update(order: StoredOrder, next: OrderStatus, why?: string) {
    const previous = [...ordersRef.current];
    setOrders((prev) =>
      prev.map((o) =>
        o.id === order.id
          ? {
              ...o,
              status: next,
              updated_at: new Date().toISOString(),
              cancellation_reason: next === "cancelled" ? why?.trim() || o.cancellation_reason : o.cancellation_reason,
            }
          : o
      )
    );
    setDeliver(null);
    setCancel(null);
    setReason("");
    setReasonError("");
    setBusy(order.id);
    setError("");
    setNotice("");
    try {
      await api("/api/orders", {
        method: "PATCH",
        body: {
          restaurant,
          id: order.id,
          from: order.status,
          status: next,
          reason: next === "cancelled" ? why?.trim() : undefined,
        },
      });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      toast.show(
        next === "served" ? "Delivered. Nice work!" : next === "cancelled" ? "Order cancelled" : next === "preparing" ? "Preparing started" : "Order accepted",
        next === "cancelled" ? "info" : "success"
      );
      load(false, true);
    } catch (e) {
      setOrders(previous);
      if (e instanceof ApiError && e.status === 409) {
        setNotice(e.message || "This order was just updated by someone else.");
        load(false, true);
      } else {
        setError(e instanceof Error ? e.message : "Couldn’t update order");
      }
    } finally {
      setBusy(null);
    }
  }

  // A rush: accept everything that is waiting with one tap. Each order is still checked by the server on its own.
  async function acceptAll() {
    const waiting = ordersRef.current.filter((o) => o.status === "new");
    if (!waiting.length) return;
    setBusy("all");
    setError("");
    let done = 0;
    for (const o of waiting) {
      try {
        await api("/api/orders", { method: "PATCH", body: { restaurant, id: o.id, from: "new", status: "accepted" } });
        done++;
      } catch (e) {
        if (!(e instanceof ApiError && e.status === 409)) {
          setError(e instanceof Error ? e.message : "Couldn’t accept every order");
          break;
        }
      }
    }
    setBusy(null);
    if (done) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      toast.show(done === 1 ? "Order accepted" : `${done} orders accepted`, "success");
    }
    load(false, true);
  }

  function pressAction(order: StoredOrder, next: OrderStatus) {
    if (next === "cancelled") {
      setCancel(order);
      setReason("");
      setReasonError("");
    } else if (next === "served") {
      setDeliver(order);
    } else {
      update(order, next);
    }
  }

  function submitCancel() {
    if (!cancel) return;
    if (reason.trim().length < 2) {
      setReasonError("A cancellation reason is required. The customer will see it.");
      return;
    }
    update(cancel, "cancelled", reason.trim());
  }

  return (
    <Screen
      refreshing={refreshing}
      onRefresh={() => load(false, false)}
    >
      <ServiceRequests restaurant={restaurant} />

      {/* One quiet toolbar: live status on the left, three 44px icon buttons on the right. */}
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", minHeight: 44 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8, flex: 1 }}>
          <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: live ? colors.success : colors.danger }} />
          <Text style={{ fontSize: 13, color: colors.muted }} numberOfLines={1}>
            {live ? `Live${lastAt ? ` · ${lastAt}` : ""}` : "Offline · retrying"}
          </Text>
        </View>
        <TourTarget id="orderFilters">
          <IconButton name={searchOpen ? "close" : "search"} label={searchOpen ? "Close search" : "Search orders"} onPress={() => { setSearchOpen((o) => !o); if (searchOpen) setSearch(""); }} />
        </TourTarget>
        <TourTarget id="alertToggle">
          <IconButton
            name={alertsOn ? "notifications" : "notifications-off-outline"}
            label={alertsOn ? "Turn off alert buzz" : "Turn on alert buzz"}
            active={alertsOn}
            onPress={() => {
              setAlertsOn(!alertsOn);
              toast.show(!alertsOn ? "Alert buzz on. Your phone vibrates for every new order." : "Alert buzz off.", "info");
            }}
          />
        </TourTarget>
        <TourTarget id="orderViews">
          <IconButton name="ellipsis-horizontal" label="More order views" onPress={() => setMore(true)} />
        </TourTarget>
      </View>

      {searchOpen ? (
        <Field guide={G.orderSearch} label="Search" value={search} onChangeText={setSearch} placeholder="Guest, order number or table" autoCapitalize="none" autoFocus />
      ) : null}

      <TourTarget id="kpis">
        <Segmented
          value={segment === "cancelled" ? "" : segment}
          onChange={(k) => setSegment(k as Segment)}
          items={[
            { key: "new", label: "New", count: summary.new },
            { key: "progress", label: "In progress", count: summary.accepted + summary.preparing },
            { key: "done", label: "Done", count: summary.served },
          ]}
        />
      </TourTarget>

      {view !== "today" || segment === "cancelled" ? (
        <View style={{ flexDirection: "row", gap: 8, flexWrap: "wrap" }}>
          {view !== "today" ? <Chip label={`${view === "history" ? "Order history" : "Earlier unfinished"}  ✕`} selected onPress={() => chooseView("today")} /> : null}
          {segment === "cancelled" ? <Chip label="Cancelled orders  ✕" selected onPress={() => setSegment("new")} /> : null}
        </View>
      ) : null}

      {view === "history" && (
        <Card>
          <Row style={{ justifyContent: "space-between" }}>
            <Button title="Previous" variant="secondary" small onPress={() => setHistoryDate(shiftDay(historyDate, -1))} />
            <Text style={{ fontWeight: "600", color: colors.ink }}>{historyDate}</Text>
            <Button title="Next" variant="secondary" small disabled={historyDate >= indiaDate()} onPress={() => setHistoryDate(shiftDay(historyDate, 1))} />
          </Row>
        </Card>
      )}

      {!live && orders.length ? (
        <Card style={{ backgroundColor: colors.warnSoft }}>
          <Text style={{ color: colors.warn }}>
            <Text style={{ fontWeight: "800" }}>Connection warning: </Text>
            could not fetch the latest live updates. Showing the last received orders.
          </Text>
        </Card>
      ) : null}
      <ErrorText>{error}</ErrorText>
      {notice ? (
        <Card style={{ backgroundColor: colors.warnSoft }}>
          <Text style={{ color: colors.warn }}>{notice}</Text>
        </Card>
      ) : null}

      {loading && !orders.length ? <Loading label="Loading orders…" /> : null}
      {!loading && !error && !orders.length ? (
        <Empty title={emptyTitle[segment]} text="Orders placed by customers appear here automatically. Pull down to refresh." />
      ) : null}

      {segment === "new" && orders.filter((o) => o.status === "new").length > 1 && view === "today" ? (
        <Button
          title={busy === "all" ? "Accepting…" : `Accept all ${orders.filter((o) => o.status === "new").length} new orders`}
          variant="secondary"
          disabled={busy !== null}
          onPress={acceptAll}
        />
      ) : null}

      {orders.map((o, idx) => {
        const s = statusStyle[o.status] || statusStyle.new;
        const actions = (transitions[o.status] || []).filter((a) => a !== "cancelled" || canCancel);
        const forward = actions.find((a) => a !== "cancelled");
        const canVoid = actions.includes("cancelled");
        return (
          <FadeIn key={o.id} index={idx}>
          <Pulse active={o.status === "new"}>
          <Card>
            {o.is_test === 1 ? (
              <View style={{ backgroundColor: colors.dangerSoft, borderRadius: 8, padding: 8 }}>
                <Text style={{ color: colors.danger, fontWeight: "600", fontSize: 13 }}>TEST ORDER. DO NOT PREPARE OR CHARGE.</Text>
              </View>
            ) : null}
            <Row style={{ justifyContent: "space-between", alignItems: "flex-start" }}>
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={{ fontSize: 18, fontWeight: "600", color: colors.ink }}>Table {o.table_label}</Text>
                <Text style={{ fontSize: 13, color: colors.muted }}>
                  {shortId(o.id)} · {orderTime(o.created_at)}
                </Text>
              </View>
              <Badge label={s.label.toUpperCase()} bg={s.bg} fg={s.fg} />
              {canVoid ? <IconButton name="ellipsis-vertical" label="Order options" onPress={() => setMenuOrder(o)} /> : null}
            </Row>

            <View style={{ gap: 6, marginTop: 4 }}>
              {o.items.map((i) => (
                <Row key={i.id} style={{ justifyContent: "space-between" }}>
                  <Text style={{ color: colors.ink, flex: 1, fontSize: 15 }}>
                    <Text style={{ fontWeight: "600" }}>{i.quantity}× </Text>
                    {i.name}
                  </Text>
                  <Text style={{ color: colors.ink, fontSize: 15 }}>{money(i.unitPrice * i.quantity)}</Text>
                </Row>
              ))}
            </View>

            {o.customer_name ? <Text style={{ fontSize: 14, color: colors.muted }}>Guest: {o.customer_name}</Text> : null}
            {o.notes ? (
              <View style={{ backgroundColor: colors.warnSoft, borderRadius: 8, padding: 10 }}>
                <Text style={{ color: colors.warn, fontSize: 14 }}>
                  <Text style={{ fontWeight: "600" }}>Guest’s note: </Text>
                  {o.notes}
                </Text>
              </View>
            ) : null}

            <Row style={{ justifyContent: "space-between", borderTopWidth: 1, borderTopColor: colors.line, paddingTop: 10 }}>
              <Text style={{ fontWeight: "600", color: colors.ink, fontSize: 15 }}>Total · pay at restaurant</Text>
              <Text style={{ fontWeight: "600", color: colors.ink, fontSize: 17 }}>{money(o.total)}</Text>
            </Row>

            {o.completed_at ? (
              <Text style={{ fontSize: 13, color: colors.muted }}>
                Delivered {orderTime(o.completed_at)}
                {o.completed_by ? ` by ${o.completed_by}` : ""}
              </Text>
            ) : null}

            {o.status === "cancelled" ? (
              <View style={{ backgroundColor: colors.dangerSoft, borderRadius: 8, padding: 10, gap: 2 }}>
                <Text style={{ color: colors.danger, fontWeight: "600", fontSize: 14 }}>
                  Cancelled by {o.cancelled_by_name || o.cancelled_by || "Staff"}
                  {o.cancelled_by_role ? ` (${o.cancelled_by_role})` : ""}
                </Text>
                {o.cancellation_reason ? (
                  <Text style={{ color: colors.ink, fontSize: 14 }}>
                    <Text style={{ fontWeight: "600" }}>Reason: </Text>
                    {o.cancellation_reason}
                  </Text>
                ) : null}
                <Text style={{ fontSize: 13, color: colors.muted }}>{orderTime(o.cancelled_at || o.updated_at)}</Text>
              </View>
            ) : null}

            {forward ? (
              <Button
                title={busy === o.id ? "Updating…" : actionLabels[forward]}
                disabled={busy !== null}
                onPress={() => pressAction(o, forward)}
                style={{ marginTop: 4 }}
              />
            ) : null}
          </Card>
          </Pulse>
          </FadeIn>
        );
      })}

      {hasMore ? (
        <Button title="Load older orders" variant="secondary" onPress={() => load(true)} loading={refreshing} />
      ) : null}

      <Sheet visible={more} onClose={() => setMore(false)} title="Order views">
        {(
          [
            ["today", "Today’s orders", "Orders since midnight India time (IST)"],
            ...(canSeeHistory ? ([["unfinished", "Earlier unfinished", "Older orders nobody finished"], ["history", "Order history", "Look back at any date"]] as [string, string, string][]) : []),
          ] as [string, string, string][]
        ).map(([k, label, hint]) => (
          <MenuRow key={k} label={label} hint={hint} checked={view === k && segment !== "cancelled"} onPress={() => { chooseView(k); setMore(false); }} />
        ))}
        <MenuRow label="Cancelled orders" hint="Voided tickets with their reasons" checked={segment === "cancelled"} onPress={() => { setSegment("cancelled"); setMore(false); }} />
      </Sheet>

      <Sheet visible={!!menuOrder} onClose={() => setMenuOrder(null)} title={`Order ${menuOrder ? shortId(menuOrder.id) : ""}`}>
        <Muted>Table {menuOrder?.table_label}</Muted>
        <Button
          title="Cancel this order"
          variant="danger"
          onPress={() => {
            const o = menuOrder;
            setMenuOrder(null);
            if (o) pressAction(o, "cancelled");
          }}
        />
        <Button title="Keep order" variant="secondary" onPress={() => setMenuOrder(null)} />
      </Sheet>

      <Sheet visible={!!deliver} onClose={() => setDeliver(null)} title="Confirm delivery">
        <Text style={{ color: colors.ink, fontSize: 15 }}>
          Have all items in this order been delivered to table {deliver?.table_label}?
        </Text>
        <Button title="Confirm delivered" onPress={() => deliver && update(deliver, "served")} disabled={busy !== null} />
        <Button title="Not yet" variant="secondary" onPress={() => setDeliver(null)} />
      </Sheet>

      <Sheet visible={!!cancel} onClose={() => setCancel(null)} title={`Cancel order ${cancel ? shortId(cancel.id) : ""}?`}>
        <Muted>
          Table {cancel?.table_label}. Enter the reason. It is shown to the customer on their order tracking screen.
        </Muted>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
          {["Out of stock", "Guest left", "Duplicate order", "Kitchen closed"].map((q) => (
            <Chip key={q} label={q} selected={reason === q} onPress={() => { setReason(q); setReasonError(""); }} />
          ))}
        </View>
        <Field
          guide={G.cancelReason}
          label="Cancellation reason"
          value={reason}
          onChangeText={setReason}
          multiline
          placeholder="Enter mandatory cancellation reason…"
        />
        <ErrorText>{reasonError}</ErrorText>
        <Button title="Cancel order" variant="danger" onPress={submitCancel} disabled={busy !== null} />
        <Button title="Keep order" variant="secondary" onPress={() => setCancel(null)} />
      </Sheet>
    </Screen>
  );
}
