// Subscriptions: catalog loading, prices and money formatting.
// The database (migration 0028) is the source of truth; the price math
// here only mirrors quote_subscription() so the builder can update
// instantly. Checkout always asks the server for the final price.
import { useEffect, useState } from "react";
import { supabase } from "./supabase";

export const FEATURE_ICONS = {
  courses: "book",
  code_lab: "code",
  data_lab: "chart",
  robot_lab: "play",
  live_classes: "video",
  certificates: "award",
  data_reader: "list",
};

// Where each feature lives in the app, for "Open" links.
export const FEATURE_LINKS = {
  courses: "/courses",
  code_lab: "/sandbox",
  data_lab: "/learn",
  robot_lab: "/simulation",
  live_classes: "/classes",
  certificates: "/profile",
  data_reader: "/learn",
};

export const LIMIT_LABELS = {
  code_runs_per_day: { label: "Code runs a day", unit: "runs a day" },
  projects: { label: "Projects", unit: "projects" },
  live_classes_per_month: { label: "Live classes a month", unit: "live classes a month" },
};

const CURRENCY_KEY = "ignite.currency";

export function savedCurrency() {
  try {
    return localStorage.getItem(CURRENCY_KEY) === "USD" ? "USD" : "BDT";
  } catch {
    return "BDT";
  }
}

export function saveCurrency(c) {
  try {
    localStorage.setItem(CURRENCY_KEY, c);
  } catch {
    /* private mode */
  }
}

export function money(amount, currency = "BDT") {
  if (amount === null || amount === undefined || amount === "") return "";
  const n = Number(amount);
  if (currency === "USD") {
    return `$${n.toLocaleString("en-US", { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 })}`;
  }
  return `৳${Math.round(n).toLocaleString("en-US")}`;
}

/** Price of a plan for a currency and interval, or null when not offered. */
export function planPrice(plan, currency, interval) {
  if (!plan) return null;
  const key = `price_${interval === "year" ? "year" : "month"}_${currency === "USD" ? "usd" : "bdt"}`;
  const v = plan[key];
  return v === null || v === undefined ? null : Number(v);
}

export function featurePrice(feature, currency) {
  const v = currency === "USD" ? feature.price_month_usd : feature.price_month_bdt;
  return v === null || v === undefined ? null : Number(v);
}

const round = (n, currency) => (currency === "USD" ? Math.round(n * 100) / 100 : Math.round(n));

/** Mirror of the custom-package math in quote_subscription(). */
export function customPrice(keys, catalog, currency, interval) {
  const { features, settings } = catalog;
  const chosen = features.filter((f) => keys.includes(f.key));
  const sum = chosen.reduce((s, f) => s + (featurePrice(f, currency) || 0), 0);
  const n = chosen.length;
  const pct = n >= 4 ? Number(settings.discount_4) : n === 3 ? Number(settings.discount_3) : n === 2 ? Number(settings.discount_2) : 0;
  let month = round(sum * (1 - pct / 100), currency);
  const min = Number(currency === "USD" ? settings.custom_min_usd : settings.custom_min_bdt);
  if (n > 0) month = Math.max(month, min);
  const months = Number(settings.yearly_months);
  const total = interval === "year" ? round(month * months, currency) : month;
  const full = interval === "year" ? round(sum * months, currency) : sum;
  return { sum, pct, month, total, full, saving: full - total, count: n };
}

/** Sum of single-feature prices of a plan: the "worth" anchor. */
export function planWorth(plan, catalog, currency, interval) {
  const sum = (plan.features || []).reduce((s, k) => {
    const f = catalog.features.find((x) => x.key === k);
    return s + ((f && featurePrice(f, currency)) || 0);
  }, 0);
  return interval === "year" ? round(sum * Number(catalog.settings.yearly_months), currency) : sum;
}

/** Cheapest public plan that includes a feature. */
export function cheapestPlanWith(key, catalog, currency = "BDT") {
  return catalog.plans
    .filter((p) => p.is_active && p.is_public && ["single", "bundle"].includes(p.kind) && p.features.includes(key))
    .map((p) => ({ plan: p, price: planPrice(p, currency, "month") }))
    .filter((x) => x.price !== null)
    .sort((a, b) => a.price - b.price)[0] || null;
}

/** Bundles that hold every chosen feature and cost no more than the custom price. */
export function betterBundle(keys, total, catalog, currency, interval) {
  if (!keys.length) return null;
  return catalog.plans
    .filter((p) => p.is_active && p.is_public && ["single", "bundle"].includes(p.kind))
    .filter((p) => keys.every((k) => p.features.includes(k)))
    .map((p) => ({ plan: p, price: planPrice(p, currency, interval) }))
    .filter((x) => x.price !== null && x.price <= total)
    .sort((a, b) => b.plan.features.length - a.plan.features.length || a.price - b.price)[0] || null;
}

export async function loadCatalog() {
  const [f, p, pf, s] = await Promise.all([
    supabase.from("billing_features").select("*").order("sort_order"),
    supabase.from("billing_plans").select("*").order("sort_order"),
    supabase.from("billing_plan_features").select("plan_id, feature_key"),
    supabase.from("billing_settings").select("*").maybeSingle(),
  ]);
  const error = f.error || p.error || pf.error || s.error;
  if (error) return { error };
  const byPlan = {};
  for (const r of pf.data || []) (byPlan[r.plan_id] ||= []).push(r.feature_key);
  const order = Object.fromEntries((f.data || []).map((x, i) => [x.key, i]));
  const plans = (p.data || []).map((x) => ({
    ...x,
    features: (byPlan[x.id] || []).sort((a, b) => (order[a] ?? 99) - (order[b] ?? 99)),
  }));
  return { features: f.data || [], plans, settings: s.data || {}, error: null };
}

export function useCatalog() {
  const [state, setState] = useState({ loading: true, catalog: null, error: null });
  const [tick, setTick] = useState(0);
  useEffect(() => {
    let alive = true;
    loadCatalog().then((r) => {
      if (!alive) return;
      if (r.error) setState({ loading: false, catalog: null, error: r.error });
      else setState({ loading: false, catalog: r, error: null });
    });
    return () => {
      alive = false;
    };
  }, [tick]);
  return { ...state, reload: () => setTick((t) => t + 1) };
}

export const SOURCE_LABELS = {
  payment: "Paid",
  trial: "Free trial",
  grant: "Given by admin",
  legacy: "Paid",
  coupon: "Coupon",
};

export const fmtDate = (d) =>
  d ? new Date(d).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" }) : "";

export const daysLeft = (d) => (d ? Math.ceil((new Date(d).getTime() - Date.now()) / 86400000) : null);
