import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { supabase } from "../../../lib/supabase";
import { money } from "../../../lib/billing";
import { Panel, EmptyState, Skeleton } from "../../../components/admin/ui";

const DAY = 86400000;

function sumBy(rows, cur) {
  return rows.filter((r) => (r.currency || "BDT") === cur).reduce((s, r) => s + Number(r.amount || 0), 0);
}

export default function RevenueTab() {
  const [data, setData] = useState(null);

  useEffect(() => {
    const now = new Date().toISOString();
    Promise.all([
      supabase.from("payments").select("amount, currency, plan_name, paid_at, created_at").eq("status", "completed").order("paid_at", { ascending: false }).limit(5000),
      supabase.from("memberships").select("id, user_id, name, source, plan_id, amount, list_price, currency, billing_interval, starts_at, ends_at, status").eq("status", "active").or(`ends_at.is.null,ends_at.gt.${now}`),
      supabase.from("payment_requests").select("id", { count: "exact", head: true }).eq("status", "pending"),
      supabase.from("licence_seats").select("id", { count: "exact", head: true }),
    ]).then(([pay, mem, pend, seats]) => {
      setData({
        payments: pay.data || [],
        memberships: mem.data || [],
        pending: pend.count || 0,
        seats: seats.count || 0,
        error: pay.error || mem.error,
      });
    });
  }, []);

  const stats = useMemo(() => {
    if (!data) return null;
    const t = Date.now();
    const at = (r) => new Date(r.paid_at || r.created_at).getTime();
    const monthStart = new Date();
    monthStart.setDate(1);
    monthStart.setHours(0, 0, 0, 0);
    const thisMonth = data.payments.filter((r) => at(r) >= monthStart.getTime());
    const last30 = data.payments.filter((r) => at(r) >= t - 30 * DAY);
    const live = data.memberships.filter((m) => new Date(m.starts_at).getTime() <= t);
    const paid = live.filter((m) => ["payment", "legacy", "coupon"].includes(m.source));
    // Monthly recurring revenue: each paid term spread over its months.
    const mrr = { BDT: 0, USD: 0 };
    for (const m of paid) {
      const v = Number(m.list_price ?? m.amount ?? 0);
      mrr[m.currency || "BDT"] += m.billing_interval === "year" ? v / 12 : v;
    }
    const byPlan = {};
    for (const m of live) {
      const k = m.source === "trial" ? "Trials" : m.source === "grant" ? "Given by admin" : m.name;
      byPlan[k] = (byPlan[k] || 0) + 1;
    }
    const byPlanRevenue = {};
    for (const r of last30) {
      const k = `${r.plan_name}|${r.currency || "BDT"}`;
      byPlanRevenue[k] = (byPlanRevenue[k] || 0) + Number(r.amount || 0);
    }
    const ending = paid.filter((m) => m.ends_at && new Date(m.ends_at).getTime() < t + 7 * DAY).length;
    // last 6 months, BDT and USD
    const months = [];
    for (let i = 5; i >= 0; i--) {
      const d = new Date();
      d.setDate(1);
      d.setMonth(d.getMonth() - i);
      d.setHours(0, 0, 0, 0);
      const e = new Date(d);
      e.setMonth(e.getMonth() + 1);
      const rows = data.payments.filter((r) => at(r) >= d.getTime() && at(r) < e.getTime());
      months.push({ label: d.toLocaleDateString(undefined, { month: "short" }), BDT: sumBy(rows, "BDT"), USD: sumBy(rows, "USD") });
    }
    return {
      month: { BDT: sumBy(thisMonth, "BDT"), USD: sumBy(thisMonth, "USD") },
      last30: { BDT: sumBy(last30, "BDT"), USD: sumBy(last30, "USD") },
      all: { BDT: sumBy(data.payments, "BDT"), USD: sumBy(data.payments, "USD") },
      mrr,
      paidMembers: new Set(paid.map((m) => m.user_id)).size,
      trials: live.filter((m) => m.source === "trial").length,
      byPlan: Object.entries(byPlan).sort((a, b) => b[1] - a[1]),
      byPlanRevenue: Object.entries(byPlanRevenue).sort((a, b) => b[1] - a[1]),
      ending,
      months,
    };
  }, [data]);

  if (!data) return <Skeleton height={300} />;
  if (data.error) return <div className="adm-notice adm-notice-danger">{data.error.message}</div>;

  const both = (o) => (
    <>
      {money(o.BDT, "BDT")}
      {o.USD > 0 && <span className="sub-kpi-sub"> + {money(o.USD, "USD")}</span>}
    </>
  );
  const maxBar = Math.max(1, ...stats.months.map((m) => m.BDT));

  return (
    <div className="sub-stack">
      <div className="sub-kpis">
        <div className="sub-kpi"><div className="sub-kpi-label">This month</div><div className="sub-kpi-value">{both(stats.month)}</div></div>
        <div className="sub-kpi"><div className="sub-kpi-label">Monthly recurring</div><div className="sub-kpi-value">{both(stats.mrr)}</div><div className="sub-kpi-hint">Paid plans, yearly ones spread over 12 months</div></div>
        <div className="sub-kpi"><div className="sub-kpi-label">Paying members</div><div className="sub-kpi-value">{stats.paidMembers}</div><div className="sub-kpi-hint">{stats.trials} on a trial · {data.seats} school seats</div></div>
        <div className="sub-kpi">
          <div className="sub-kpi-label">Needs attention</div>
          <div className="sub-kpi-value">{data.pending}</div>
          <div className="sub-kpi-hint">
            <Link className="adm-link" to="/admin/payments">payments to confirm</Link> · {stats.ending} plans end this week
          </div>
        </div>
      </div>

      <div className="sub-two">
        <Panel title="Revenue by month (taka)">
          <div className="sub-bars" role="img" aria-label="Revenue in taka for the last six months">
            {stats.months.map((m) => (
              <div key={m.label} className="sub-bar-col">
                <span className="sub-bar-val">{m.BDT ? money(m.BDT, "BDT") : ""}</span>
                <span className="sub-bar" style={{ height: `${Math.round((m.BDT / maxBar) * 100)}%` }} />
                <span className="sub-bar-label">{m.label}</span>
              </div>
            ))}
          </div>
          {stats.months.some((m) => m.USD > 0) && (
            <p className="adm-help">US dollars: {stats.months.map((m) => `${m.label} ${money(m.USD, "USD")}`).join(" · ")}</p>
          )}
          <p className="adm-help">All time: {money(stats.all.BDT, "BDT")}{stats.all.USD ? ` and ${money(stats.all.USD, "USD")}` : ""}. Includes certificate payments.</p>
        </Panel>

        <Panel title="Active access by plan">
          {stats.byPlan.length === 0 ? (
            <EmptyState title="Nobody has a plan yet" />
          ) : (
            <ul className="sub-list">
              {stats.byPlan.map(([k, n]) => (
                <li key={k}><span>{k}</span><strong>{n}</strong></li>
              ))}
            </ul>
          )}
        </Panel>
      </div>

      <Panel title="Last 30 days by plan">
        {stats.byPlanRevenue.length === 0 ? (
          <EmptyState title="No confirmed payments in the last 30 days" />
        ) : (
          <ul className="sub-list">
            {stats.byPlanRevenue.map(([k, v]) => {
              const [name, cur] = k.split("|");
              return <li key={k}><span>{name}</span><strong>{money(v, cur)}</strong></li>;
            })}
          </ul>
        )}
      </Panel>
    </div>
  );
}
