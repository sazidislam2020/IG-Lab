import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useAuth } from "../../contexts/AuthContext";
import { useEntitlements, billingChanged } from "../../contexts/EntitlementsContext";
import { supabase } from "../../lib/supabase";
import {
  useCatalog, money, fmtDate, daysLeft, SOURCE_LABELS, FEATURE_ICONS, FEATURE_LINKS, LIMIT_LABELS, savedCurrency,
} from "../../lib/billing";
import { PageHeader, Button, Badge, Dialog, Field, Skeleton, useToast } from "../../components/admin/ui";
import { fullDate, timeAgo } from "../../components/admin/format";
import Icon from "../../components/Icon";
import "../StudentPages.css";
import "./Billing.css";

const STATUS = {
  pending: { tone: "warn", label: "Waiting for confirmation" },
  approved: { tone: "success", label: "Confirmed" },
  rejected: { tone: "danger", label: "Not confirmed" },
};

/** Checkout link that buys the same thing again. */
function renewHref(m, catalog) {
  const interval = m.billing_interval === "year" ? "year" : "month";
  const currency = m.currency || savedCurrency();
  const plan = m.plan_id && catalog?.plans.find((p) => p.id === m.plan_id && p.is_active && ["single", "bundle"].includes(p.kind));
  if (plan) return `/checkout?plan=${plan.slug}&interval=${interval}&currency=${currency}`;
  return `/checkout?features=${(m.features || []).join(",")}&interval=${interval}&currency=${currency}`;
}

export default function MyPlan() {
  const { user, isApproved } = useAuth();
  const ent = useEntitlements();
  const { catalog } = useCatalog();
  const [params] = useSearchParams();
  const [history, setHistory] = useState(null);
  const [toast, showToast] = useToast();
  const [confirmCancel, setConfirmCancel] = useState(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!user?.id) return;
    supabase
      .from("payment_requests")
      .select("id, kind, plan_name, amount, currency, transaction_id, status, admin_note, created_at, courses(title)")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .then(({ data }) => setHistory(data || []));
  }, [user?.id, ent.memberships.length]);

  useEffect(() => {
    ent.refresh(); // usage counts change while using the app
    if (params.get("trial")) showToast("Your free trial has started. Everything is open.");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function setCancel(m, cancel) {
    setBusy(true);
    const { error } = await supabase.rpc("set_membership_cancel", { p_membership: m.id, p_cancel: cancel });
    setBusy(false);
    setConfirmCancel(null);
    if (error) return showToast(error.message, "error");
    showToast(cancel ? `${m.name} won't be renewed. It stays active until ${fmtDate(m.ends_at)}.` : `${m.name} will renew as usual.`);
    billingChanged();
  }

  async function startTrial() {
    const { error } = await supabase.rpc("start_trial");
    if (error) return showToast(error.message, "error");
    showToast("Your free trial has started. Everything is open.");
    billingChanged();
  }

  if (ent.isStaff) {
    return (
      <>
        <PageHeader title="My plan" />
        <div className="adm-notice">As staff you have every feature and no limits. <Link className="adm-link" to="/pricing">See plans</Link> as members see them.</div>
        <SchoolSection showToast={showToast} />
      </>
    );
  }

  const loading = ent.loading || !catalog;
  const pending = history?.find((r) => ["plan", "subscription"].includes(r.kind) && r.status === "pending");
  const sellable = catalog ? catalog.features.filter((f) => f.is_active) : [];
  const paid = ent.memberships.filter((m) => ["payment", "legacy", "coupon"].includes(m.source));
  const others = ent.memberships.filter((m) => !["payment", "legacy", "coupon"].includes(m.source));
  const canTrial = isApproved && ent.trial?.enabled && !ent.trial?.used;
  const missing = sellable.filter((f) => f.key !== "data_reader" && !ent.has(f.key));

  return (
    <>
      <PageHeader
        title="My plan"
        description="What you can use, what it costs, and when it renews."
        actions={<Button variant="primary" to="/pricing">{ent.hasPaidAccess ? "Change plan" : "See plans"}</Button>}
      />

      {pending && (
        <div className="adm-notice adm-notice-warn" style={{ marginBottom: 16 }}>
          Your payment for <strong>{pending.plan_name}</strong> ({money(pending.amount, pending.currency)}) is waiting for an admin to confirm it.
          We'll email you when it's done.
        </div>
      )}

      {loading ? (
        <Skeleton height={220} />
      ) : (
        <>
          {/* Plans */}
          {ent.memberships.length === 0 && ent.licences.length === 0 ? (
            <section className="mp-card mp-free">
              <div>
                <div className="mp-kicker">Your plan</div>
                <h2 className="mp-name">Free</h2>
                <p className="pr-muted">Free course modules, the Learning Engine library and a few code runs a day.</p>
              </div>
              <div className="mp-actions">
                {canTrial && (
                  <button type="button" className="adm-btn" onClick={startTrial}>
                    Try {ent.trial.plan || "everything"} free for {ent.trial.days} days
                  </button>
                )}
                <Button variant="primary" to="/pricing">See plans</Button>
              </div>
            </section>
          ) : (
            <div className="mp-list">
              {[...paid, ...others].map((m) => {
                const left = daysLeft(m.ends_at);
                const ended = m.ends_at && left <= 0;
                const isPaid = ["payment", "legacy", "coupon"].includes(m.source);
                return (
                  <section key={m.id} className="mp-card">
                    <div className="mp-head">
                      <div>
                        <div className="mp-kicker">
                          {SOURCE_LABELS[m.source] || m.source}
                          {m.billing_interval !== "none" && ` · ${m.billing_interval === "year" ? "yearly" : "monthly"}`}
                        </div>
                        <h2 className="mp-name">{m.name}</h2>
                      </div>
                      {ended ? (
                        <Badge tone="danger">Ended, {ent.graceDays} days to renew</Badge>
                      ) : m.cancel_at_period_end ? (
                        <Badge tone="warn">Ends {fmtDate(m.ends_at)}</Badge>
                      ) : m.ends_at ? (
                        <Badge tone={left <= 7 ? "warn" : "success"}>{left} day{left === 1 ? "" : "s"} left</Badge>
                      ) : (
                        <Badge tone="success">No end date</Badge>
                      )}
                    </div>
                    <ul className="mp-feats">
                      {m.features.filter((k) => k !== "data_reader").map((k) => (
                        <li key={k}><Icon name={FEATURE_ICONS[k] || "check"} size={14} /> {catalog.features.find((f) => f.key === k)?.name || k}</li>
                      ))}
                    </ul>
                    <p className="pr-muted mp-dates">
                      Started {fmtDate(m.starts_at)}
                      {m.ends_at && <> · {m.cancel_at_period_end || !isPaid ? "ends" : "renew by"} {fmtDate(m.ends_at)}</>}
                      {m.amount !== null && m.amount !== undefined && isPaid && <> · paid {money(m.amount, m.currency || "BDT")}</>}
                    </p>
                    {m.note && m.source === "grant" && <p className="pr-muted mp-dates">{m.note}</p>}
                    <div className="mp-actions">
                      {isPaid && (
                        <Link className="adm-btn adm-btn-primary" to={renewHref(m, catalog)}>
                          {left !== null && left <= 7 ? "Renew now" : "Pay for the next term"}
                        </Link>
                      )}
                      {m.source === "trial" && <Button variant="primary" to="/pricing">Keep it: choose a plan</Button>}
                      {isPaid && !m.cancel_at_period_end && (
                        <button type="button" className="adm-btn adm-btn-ghost" onClick={() => setConfirmCancel(m)}>Cancel</button>
                      )}
                      {isPaid && m.cancel_at_period_end && (
                        <button type="button" className="adm-btn" onClick={() => setCancel(m, false)} disabled={busy}>Keep renewing</button>
                      )}
                    </div>
                  </section>
                );
              })}
              {ent.licences.map((l) => (
                <section key={l.id} className="mp-card">
                  <div className="mp-head">
                    <div>
                      <div className="mp-kicker">School seat</div>
                      <h2 className="mp-name">{l.plan} at {l.name}</h2>
                    </div>
                    <Badge tone="success">Until {fmtDate(l.ends_at)}</Badge>
                  </div>
                  <p className="pr-muted mp-dates">Joined {fmtDate(l.joined_at)}. Your school pays for this seat.</p>
                </section>
              ))}
            </div>
          )}

          {ent.upcoming.length > 0 && (
            <div className="adm-notice" style={{ margin: "12px 0" }}>
              {ent.upcoming.map((m) => (
                <div key={m.id}>
                  Next: <strong>{m.name}</strong> starts {fmtDate(m.starts_at)} and runs until {fmtDate(m.ends_at)}.
                </div>
              ))}
            </div>
          )}

          {/* Features */}
          <section className="mp-section" aria-labelledby="mp-feat-h">
            <h2 className="st-day-label" id="mp-feat-h">Your features</h2>
            <div className="mp-feature-grid">
              {sellable.map((f) => {
                const on = ent.has(f.key);
                return (
                  <div key={f.key} className={`mp-feature${on ? "" : " mp-feature-off"}`}>
                    <span className="mp-feature-icon" aria-hidden="true"><Icon name={on ? FEATURE_ICONS[f.key] || "check" : "lock"} size={16} /></span>
                    <span className="mp-feature-name">{f.name}</span>
                    {on ? (
                      FEATURE_LINKS[f.key] && <Link className="adm-link" to={FEATURE_LINKS[f.key]}>Open</Link>
                    ) : (
                      <Link className="adm-link" to={`/pricing?feature=${f.key}`}>Add</Link>
                    )}
                  </div>
                );
              })}
            </div>
            {missing.length > 0 && ent.hasPaidAccess && (
              <p className="pr-muted" style={{ marginTop: 8 }}>
                Want more? <Link className="adm-link" to="/pricing">Upgrade</Link>; the unused days of your plan count towards the new one.
              </p>
            )}
          </section>

          {/* Limits */}
          <section className="mp-section" aria-labelledby="mp-lim-h">
            <h2 className="st-day-label" id="mp-lim-h">Limits</h2>
            <div className="mp-limits">
              {Object.entries(LIMIT_LABELS).map(([k, l]) => {
                const max = ent.limit(k);
                const used = k === "code_runs_per_day" ? ent.usage.code_runs_today : k === "projects" ? ent.usage.projects : null;
                const pct = max && used !== null ? Math.min(100, Math.round((used / max) * 100)) : 0;
                return (
                  <div key={k} className="mp-limit">
                    <div className="mp-limit-top">
                      <span>{l.label}</span>
                      <strong>{max === null ? "Unlimited" : used !== null ? `${used} of ${max}` : `${max}`}</strong>
                    </div>
                    {max !== null && used !== null && (
                      <div className="mp-bar" role="progressbar" aria-valuemin={0} aria-valuemax={max} aria-valuenow={used} aria-label={l.label}>
                        <span style={{ width: `${pct}%` }} className={pct >= 100 ? "mp-bar-full" : ""} />
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        </>
      )}

      <SchoolSection showToast={showToast} />

      {history && history.length > 0 && (
        <section className="st-pay-history">
          <h2 className="st-day-label">Your payments</h2>
          <div className="adm-table-wrap">
            <table className="adm-table">
              <thead>
                <tr><th>For</th><th className="adm-cell-right">Amount</th><th>Transaction ID</th><th>Status</th></tr>
              </thead>
              <tbody>
                {history.map((r) => {
                  const s = STATUS[r.status] || STATUS.pending;
                  return (
                    <tr key={r.id}>
                      <td className="adm-cell-primary" data-label="For">
                        <span className="adm-person-name">{r.kind === "certificate" ? `Certificate, ${r.courses?.title || "course"}` : r.kind === "plan" ? `${r.plan_name} plan` : r.plan_name}</span>
                        <span className="adm-cell-muted" title={fullDate(r.created_at)}> Sent {timeAgo(r.created_at)}</span>
                      </td>
                      <td className="adm-cell-right tv-num" data-label="Amount">{money(r.amount, r.currency || "BDT")}</td>
                      <td className="st-pay-mono" data-label="Transaction ID">{r.transaction_id}</td>
                      <td data-label="Status">
                        <Badge tone={s.tone}>{s.label}</Badge>
                        {r.status === "rejected" && r.admin_note && <div className="st-pay-note">{r.admin_note}</div>}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {confirmCancel && (
        <Dialog
          title={`Cancel ${confirmCancel.name}?`}
          onClose={() => setConfirmCancel(null)}
          footer={
            <>
              <Button variant="ghost" onClick={() => setConfirmCancel(null)}>Keep my plan</Button>
              <Button variant="danger" onClick={() => setCancel(confirmCancel, true)} disabled={busy}>Cancel at the end of the term</Button>
            </>
          }
        >
          <p>
            You keep everything until <strong>{fmtDate(confirmCancel.ends_at)}</strong>, then move to Free. We won't send renewal reminders.
            Your projects, progress and certificates stay. Payments already made aren't refunded automatically; reply to any of our emails if
            you need help.
          </p>
        </Dialog>
      )}
      {toast}
    </>
  );
}

/** Join a school with a code; teachers who own a licence manage seats elsewhere. */
function SchoolSection({ showToast }) {
  const ent = useEntitlements();
  const { isApproved } = useAuth();
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [leaving, setLeaving] = useState(null);

  async function join(e) {
    e.preventDefault();
    if (!code.trim()) return;
    setBusy(true);
    const { data, error } = await supabase.rpc("join_licence", { p_code: code.trim() });
    setBusy(false);
    if (error) return showToast(error.message, "error");
    setCode("");
    showToast(`You have a seat at ${data?.name}. Everything in it is open now.`);
    billingChanged();
  }

  async function leave() {
    const { data: auth } = await supabase.auth.getUser();
    const { error } = await supabase.rpc("remove_licence_seat", { p_licence: leaving.id, p_user: auth.user.id });
    setLeaving(null);
    if (error) return showToast(error.message, "error");
    showToast(`You left ${leaving.name}.`);
    billingChanged();
  }

  if (ent.isStaff) return null;
  return (
    <section className="mp-section" id="school" aria-labelledby="mp-school-h">
      <h2 className="st-day-label" id="mp-school-h">School or team</h2>
      {ent.licences.map((l) => (
        <div key={l.id} className="mp-school-row">
          <span>Seat at <strong>{l.name}</strong> ({l.plan}) until {fmtDate(l.ends_at)}</span>
          <button type="button" className="adm-btn adm-btn-ghost" onClick={() => setLeaving(l)}>Leave</button>
        </div>
      ))}
      <form className="mp-school-form" onSubmit={join}>
        <Field label="School code" help="Your teacher or school gives you this code.">
          {(id) => (
            <div className="co-coupon-row">
              <input id={id} className="adm-input st-pay-mono" value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="AB12CD34" maxLength={20} spellCheck={false} />
              <button type="submit" className="adm-btn" disabled={busy || !code.trim() || !isApproved}>{busy ? "Joining…" : "Join"}</button>
            </div>
          )}
        </Field>
      </form>
      {leaving && (
        <Dialog
          title={`Leave ${leaving.name}?`}
          onClose={() => setLeaving(null)}
          footer={
            <>
              <Button variant="ghost" onClick={() => setLeaving(null)}>Stay</Button>
              <Button variant="danger" onClick={leave}>Leave</Button>
            </>
          }
        >
          <p>You lose what the school seat gives you. You can join again with the code if a seat is free.</p>
        </Dialog>
      )}
    </section>
  );
}
