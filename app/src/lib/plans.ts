import { useCallback, useEffect, useState } from "react";
import { api } from "./api";

// The price list lives in the database and is edited by the Super Admin on the website,
// so a new plan or a new price shows up here without an app update.
export type PlanKey = string;
export type Plan = { key: string; label: string; price: number; strike: number; months: number; blurb: string; best: boolean; active: boolean; sort: number };

export type Trial = { base: number; bonus: number; total: number };

let cache: Plan[] | null = null;
let trialCache: Trial | null = null;
let payOnlineCache = false;

export async function loadPlans(): Promise<Plan[]> {
  const d = await api<{ plans: Plan[]; trialDays: number; trialBaseDays: number; trialBonusDays: number; payOnline?: boolean }>("/api/plans", { noAuthRedirect: true });
  cache = d.plans;
  payOnlineCache = !!d.payOnline;
  trialCache = { base: d.trialBaseDays, bonus: d.trialBonusDays, total: d.trialDays };
  return d.plans;
}

export const cachedTrial = () => trialCache;

export function usePlans() {
  const [plans, setPlans] = useState<Plan[] | null>(cache);
  const [trial, setTrial] = useState<Trial | null>(trialCache);
  const [payOnline, setPayOnline] = useState(payOnlineCache);
  const [error, setError] = useState("");
  const reload = useCallback(() => {
    setError("");
    loadPlans()
      .then((p) => {
        setPlans(p);
        setTrial(trialCache);
        setPayOnline(payOnlineCache);
      })
      .catch((e) => setError(e instanceof Error ? e.message : "Could not load the plans."));
  }, []);
  useEffect(() => {
    reload();
  }, [reload]);
  return { plans, trial, payOnline, error, reload };
}

export const inr = (n: number) => "₹" + n.toLocaleString("en-IN");
export const savingPct = (p: { price: number; strike: number }) => (p.strike > p.price ? Math.round(((p.strike - p.price) / p.strike) * 100) : 0);
export const perMonth = (p: { price: number; months: number }) => Math.round(p.price / p.months);

export function timeLeft(ms: number) {
  if (ms <= 0) return "Ended";
  const d = Math.floor(ms / 86400000);
  const h = Math.floor((ms % 86400000) / 3600000);
  const m = Math.floor((ms % 3600000) / 60000);
  if (d > 0) return `${d}d ${h}h`;
  if (h > 0) return `${h}h ${m}m`;
  return `${m}m`;
}
