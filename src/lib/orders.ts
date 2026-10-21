// Same order rules and formatting as the website (lib/orders.ts and lib/order-time.ts).
export type OrderStatus = "new" | "accepted" | "preparing" | "served" | "cancelled";

export type OrderLine = { id: string; name: string; quantity: number; unitPrice: number };

export type StoredOrder = {
  id: string;
  restaurant_id: string;
  restaurant_name: string;
  table_label: string;
  customer_name: string;
  notes: string;
  items: OrderLine[];
  total: number;
  status: OrderStatus;
  is_test?: number;
  completed_at?: string | null;
  completed_by?: string | null;
  cancelled_by?: string | null;
  cancelled_by_name?: string | null;
  cancelled_by_role?: string | null;
  cancellation_reason?: string | null;
  cancelled_at?: string | null;
  created_at: string;
  updated_at: string;
};

export const transitions: Record<OrderStatus, OrderStatus[]> = {
  new: ["accepted", "cancelled"],
  accepted: ["preparing", "served", "cancelled"],
  preparing: ["served", "cancelled"],
  served: [],
  cancelled: [],
};

export const actionLabels: Record<string, string> = {
  accepted: "Accept order",
  preparing: "Start preparing",
  served: "Confirm delivered",
  cancelled: "Cancel order",
};

// Order totals are stored in paise.
export const money = (paise: number) =>
  "₹" +
  ((Number(paise) || 0) / 100).toLocaleString("en-IN", { minimumFractionDigits: 0, maximumFractionDigits: 2 });

export const rupees = (value: number) =>
  "₹" + (Number(value) || 0).toLocaleString("en-IN", { minimumFractionDigits: 0, maximumFractionDigits: 2 });

const IST_OFFSET = 330 * 60 * 1000;

export function indiaDate(now = new Date()) {
  return new Date(now.getTime() + IST_OFFSET).toISOString().slice(0, 10);
}

export function orderTime(value: string) {
  const d = new Date(new Date(value).getTime() + IST_OFFSET);
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  let h = d.getUTCHours();
  const ampm = h >= 12 ? "pm" : "am";
  h = h % 12 || 12;
  const mm = String(d.getUTCMinutes()).padStart(2, "0");
  return `${d.getUTCDate()} ${months[d.getUTCMonth()]} ${d.getUTCFullYear()}, ${h}:${mm} ${ampm} IST`;
}

export function shortId(id: string) {
  return "#" + id.slice(0, 8).toUpperCase();
}
