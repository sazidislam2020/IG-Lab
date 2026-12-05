// One source of truth on screen for what the signed-in member can use.
// It reads my_entitlements() (migration 0028); the database applies the
// same rules on the server, so this only decides what to show.
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { supabase } from "../lib/supabase";
import { useAuth } from "./AuthContext";

const ALL = ["courses", "code_lab", "data_lab", "robot_lab", "live_classes", "certificates", "data_reader"];
const EntitlementsContext = createContext(null);

const EMPTY = {
  features: [],
  limits: {},
  memberships: [],
  licences: [],
  trial: { enabled: false, used: true },
  is_staff: false,
  today_code_runs: 0,
  projects: 0,
  grace_days: 3,
};

export function EntitlementsProvider({ children }) {
  const { user, profile } = useAuth();
  const [data, setData] = useState(EMPTY);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const load = useCallback(async () => {
    if (!user?.id) {
      setData(EMPTY);
      setLoading(false);
      return;
    }
    const { data: d, error: e } = await supabase.rpc("my_entitlements");
    if (e) {
      // Subscriptions not set up in the database yet: fall back to the
      // old rule (any paid plan opens everything) so nothing breaks.
      const { data: sub } = await supabase
        .from("user_subscriptions")
        .select("plan_name, expires_at")
        .eq("user_id", user.id)
        .eq("status", "active")
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      const paid = sub && sub.plan_name !== "Explorer" && (!sub.expires_at || new Date(sub.expires_at) > new Date());
      setData({ ...EMPTY, features: paid ? ALL : ["data_reader", "robot_lab", "data_lab", "live_classes"], legacy: true });
      setError(e);
    } else {
      setData({ ...EMPTY, ...d });
      setError(null);
    }
    setLoading(false);
  }, [user?.id]);

  useEffect(() => {
    setLoading(true);
    load();
  }, [load, profile?.role]);

  // Other screens ask for a refresh after a purchase, trial or seat change.
  useEffect(() => {
    const on = () => load();
    window.addEventListener("billing:changed", on);
    return () => window.removeEventListener("billing:changed", on);
  }, [load]);

  const value = useMemo(() => {
    const isStaff = !!data.is_staff || ["teacher", "admin", "super_admin"].includes(profile?.role);
    const has = (key) => isStaff || (data.features || []).includes(key);
    const limit = (key) => (isStaff ? null : data.limits?.[key] ?? null);
    const now = Date.now();
    const live = (data.memberships || []).filter((m) => new Date(m.starts_at).getTime() <= now);
    const upcoming = (data.memberships || []).filter((m) => new Date(m.starts_at).getTime() > now);
    // The membership to show as "your plan": paid first, then grant, then trial.
    const rank = { payment: 0, legacy: 0, coupon: 0, grant: 1, trial: 2 };
    const main = [...live].sort((a, b) => (rank[a.source] ?? 3) - (rank[b.source] ?? 3) || new Date(b.ends_at || 8e15) - new Date(a.ends_at || 8e15))[0] || null;
    return {
      loading,
      error,
      legacy: !!data.legacy,
      isStaff,
      features: data.features || [],
      limits: data.limits || {},
      memberships: live,
      upcoming,
      main,
      licences: data.licences || [],
      trial: data.trial || EMPTY.trial,
      usage: { code_runs_today: data.today_code_runs || 0, projects: data.projects || 0 },
      graceDays: data.grace_days ?? 3,
      hasPaidAccess: isStaff || live.length > 0 || (data.licences || []).length > 0,
      has,
      limit,
      refresh: load,
    };
  }, [data, loading, error, profile?.role, load]);

  return <EntitlementsContext.Provider value={value}>{children}</EntitlementsContext.Provider>;
}

export function useEntitlements() {
  const ctx = useContext(EntitlementsContext);
  if (!ctx) throw new Error("useEntitlements must be used within EntitlementsProvider");
  return ctx;
}

/** Tell every screen that access may have changed. */
export const billingChanged = () => window.dispatchEvent(new Event("billing:changed"));
