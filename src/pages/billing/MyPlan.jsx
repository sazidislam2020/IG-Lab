import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useAuth } from "../../contexts/AuthContext";
import { useEntitlements, billingChanged } from "../../contexts/EntitlementsContext";
import { supabase } from "../../lib/supabase";
import {
  useCatalog, money, daysLeft, FEATURE_ICONS, FEATURE_LINKS, LIMIT_LABELS, savedCurrency,
} from "../../lib/billing";
import { useLang } from "../../i18n/LanguageContext";
import { track } from "../../lib/analytics";
import { PageHeader, Button, Badge, Dialog, Field, Skeleton, useToast } from "../../components/admin/ui";
import { fullDate, timeAgo } from "../../components/admin/format";
import Icon from "../../components/Icon";
import { rich } from "./Pricing";
import "../StudentPages.css";
import "./Billing.css";

const STATUS_TONE = { pending: "warn", approved: "success", rejected: "danger" };
const SOURCES = ["payment", "trial", "grant", "legacy", "coupon"];

/** Checkout link that buys the same thing again. */
function renewHref(m, catalog) {
  const interval = m.billing_interval === "year" ? "year" : "month";
  const currency = m.currency || savedCurrency();
  const plan = m.plan_id && catalog?.plans.find((p) => p.id === m.plan_id && p.is_active && ["single", "bundle"].includes(p.kind));
  if (plan) return `/checkout?plan=${plan.slug}&interval=${interval}&currency=${currency}`;
  return `/checkout?features=${(m.features || []).join(",")}&interval=${interval}&currency=${currency}`;
}

/** Money and dates in the current language. */
function useFormat() {
  const { lang, n } = useLang();
  const mo = (amount, c) => n(money(amount, c));
  const d = (v) =>
    v ? new Date(v).toLocaleDateString(lang === "bn" ? "bn-BD" : undefined, { day: "numeric", month: "short", year: "numeric" }) : "";
  return { mo, d };
}

export default function MyPlan() {
  const { user, isApproved } = useAuth();
  const ent = useEntitlements();
  const { catalog } = useCatalog();
  const { t, n, lang } = useLang();
  const { mo, d } = useFormat();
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
    if (params.get("trial")) showToast(t("billing.trial_started_toast"));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function setCancel(m, cancel) {
    setBusy(true);
    const { error } = await supabase.rpc("set_membership_cancel", { p_membership: m.id, p_cancel: cancel });
    setBusy(false);
    setConfirmCancel(null);
    if (error) return showToast(error.message, "error");
    showToast(cancel ? t("billing.wont_renew", { name: m.name, date: d(m.ends_at) }) : t("billing.will_renew", { name: m.name }));
    billingChanged();
  }

  async function startTrial() {
    if (busy) return;
    setBusy(true);
    const { error } = await supabase.rpc("start_trial");
    setBusy(false);
    if (error) return showToast(error.message, "error");
    track("trial_started", { plan: ent.trial?.plan || "", from: "my_plan" });
    showToast(t("billing.trial_started_toast"));
    billingChanged();
  }

  if (ent.isStaff) {
    return (
      <>
        <PageHeader title={t("billing.my_plan")} />
        <div className="adm-notice">
          {rich(t("billing.staff_plan"), { link: <Link className="adm-link" to="/pricing">{t("billing.staff_plan_link")}</Link> })}
        </div>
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
  const sourceLabel = (s) => (SOURCES.includes(s) ? t(`billing.source_${s}`) : s);
  const itemName = (r) =>
    r.kind === "certificate"
      ? t("billing.item_certificate", { course: r.courses?.title || t("billing.course") })
      : r.kind === "plan"
        ? t("billing.item_plan", { name: r.plan_name })
        : r.plan_name;

  return (
    <>
      <PageHeader
        title={t("billing.my_plan")}
        description={t("billing.my_plan_desc")}
        actions={<Button variant="primary" to="/pricing">{ent.hasPaidAccess ? t("billing.change_plan") : t("billing.see_plans")}</Button>}
      />

      {pending && (
        <div className="adm-notice adm-notice-warn" style={{ marginBottom: 16 }}>
          {rich(t("billing.pending_mine"), { name: <strong>{pending.plan_name}</strong>, amount: mo(pending.amount, pending.currency) })}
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
                <div className="mp-kicker">{t("billing.your_plan")}</div>
                <h2 className="mp-name">{t("billing.free")}</h2>
                <p className="pr-muted">{t("billing.free_short")}</p>
              </div>
              <div className="mp-actions">
                {canTrial && (
                  <button type="button" className="adm-btn" onClick={startTrial} disabled={busy}>
                    {t("billing.try_plan_free", { plan: ent.trial.plan || t("billing.everything"), days: n(ent.trial.days) })}
                  </button>
                )}
                <Button variant="primary" to="/pricing">{t("billing.see_plans")}</Button>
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
                          {sourceLabel(m.source)}
                          {m.billing_interval !== "none" && ` · ${m.billing_interval === "year" ? t("billing.yearly_lc") : t("billing.monthly_lc")}`}
                        </div>
                        <h2 className="mp-name">{m.name}</h2>
                      </div>
                      {ended ? (
                        <Badge tone="danger">{t("billing.ended_renew", { days: n(ent.graceDays) })}</Badge>
                      ) : m.cancel_at_period_end ? (
                        <Badge tone="warn">{t("billing.ends_on", { date: d(m.ends_at) })}</Badge>
                      ) : m.ends_at ? (
                        <Badge tone={left <= 7 ? "warn" : "success"}>{t(left === 1 ? "billing.day_left" : "billing.days_left", { n: n(left) })}</Badge>
                      ) : (
                        <Badge tone="success">{t("billing.no_end")}</Badge>
                      )}
                    </div>
                    <ul className="mp-feats">
                      {m.features.filter((k) => k !== "data_reader").map((k) => (
                        <li key={k}><Icon name={FEATURE_ICONS[k] || "check"} size={14} /> {catalog.features.find((f) => f.key === k)?.name || k}</li>
                      ))}
                    </ul>
                    <p className="pr-muted mp-dates">
                      {t("billing.started_on", { date: d(m.starts_at) })}
                      {m.ends_at && (
                        <> · {t(m.cancel_at_period_end || !isPaid ? "billing.ends_lc" : "billing.renew_by", { date: d(m.ends_at) })}</>
                      )}
                      {m.amount !== null && m.amount !== undefined && isPaid && <> · {t("billing.paid_x", { x: mo(m.amount, m.currency || "BDT") })}</>}
                    </p>
                    {m.note && m.source === "grant" && <p className="pr-muted mp-dates">{m.note}</p>}
                    <div className="mp-actions">
                      {isPaid && (
                        <Link className="adm-btn adm-btn-primary" to={renewHref(m, catalog)}>
                          {left !== null && left <= 7 ? t("billing.renew_now") : t("billing.pay_next_term")}
                        </Link>
                      )}
                      {m.source === "trial" && <Button variant="primary" to="/pricing">{t("billing.keep_it")}</Button>}
                      {isPaid && !m.cancel_at_period_end && (
                        <button type="button" className="adm-btn adm-btn-ghost" onClick={() => setConfirmCancel(m)}>{t("billing.cancel")}</button>
                      )}
                      {isPaid && m.cancel_at_period_end && (
                        <button type="button" className="adm-btn" onClick={() => setCancel(m, false)} disabled={busy}>{t("billing.keep_renewing")}</button>
                      )}
                    </div>
                  </section>
                );
              })}
              {ent.licences.map((l) => (
                <section key={l.id} className="mp-card">
                  <div className="mp-head">
                    <div>
                      <div className="mp-kicker">{t("billing.school_seat")}</div>
                      <h2 className="mp-name">{t("billing.plan_at", { plan: l.plan, school: l.name })}</h2>
                    </div>
                    <Badge tone="success">{t("billing.until", { date: d(l.ends_at) })}</Badge>
                  </div>
                  <p className="pr-muted mp-dates">{t("billing.joined_school", { date: d(l.joined_at) })}</p>
                </section>
              ))}
            </div>
          )}

          {ent.upcoming.length > 0 && (
            <div className="adm-notice" style={{ margin: "12px 0" }}>
              {ent.upcoming.map((m) => (
                <div key={m.id}>
                  {rich(t("billing.next_plan"), { name: <strong>{m.name}</strong>, start: d(m.starts_at), end: d(m.ends_at) })}
                </div>
              ))}
            </div>
          )}

          {/* Features */}
          <section className="mp-section" aria-labelledby="mp-feat-h">
            <h2 className="st-day-label" id="mp-feat-h">{t("billing.your_features")}</h2>
            <div className="mp-feature-grid">
              {sellable.map((f) => {
                const on = ent.has(f.key);
                return (
                  <div key={f.key} className={`mp-feature${on ? "" : " mp-feature-off"}`}>
                    <span className="mp-feature-icon" aria-hidden="true"><Icon name={on ? FEATURE_ICONS[f.key] || "check" : "lock"} size={16} /></span>
                    <span className="mp-feature-name">{f.name}</span>
                    {on ? (
                      FEATURE_LINKS[f.key] && <Link className="adm-link" to={FEATURE_LINKS[f.key]} aria-label={t("billing.open_x", { name: f.name })}>{t("billing.open")}</Link>
                    ) : (
                      <Link className="adm-link" to={`/pricing?feature=${f.key}`} aria-label={t("billing.add_x", { name: f.name })}>{t("billing.add")}</Link>
                    )}
                  </div>
                );
              })}
            </div>
            {missing.length > 0 && ent.hasPaidAccess && (
              <p className="pr-muted" style={{ marginTop: 8 }}>
                {rich(t("billing.want_more"), { link: <Link className="adm-link" to="/pricing">{t("billing.upgrade")}</Link> })}
              </p>
            )}
          </section>

          {/* Limits */}
          <section className="mp-section" aria-labelledby="mp-lim-h">
            <h2 className="st-day-label" id="mp-lim-h">{t("billing.limits")}</h2>
            <div className="mp-limits">
              {Object.keys(LIMIT_LABELS).map((k) => {
                const label = t(`billing.limit_${k}`);
                const max = ent.limit(k);
                const used = k === "code_runs_per_day" ? ent.usage.code_runs_today : k === "projects" ? ent.usage.projects : null;
                const pct = max && used !== null ? Math.min(100, Math.round((used / max) * 100)) : 0;
                return (
                  <div key={k} className="mp-limit">
                    <div className="mp-limit-top">
                      <span>{label}</span>
                      <strong>
                        {max === null ? t("billing.unlimited") : used !== null ? t("billing.x_of_y", { x: n(used), y: n(max) }) : n(max)}
                      </strong>
                    </div>
                    {max !== null && used !== null && (
                      <div className="mp-bar" role="progressbar" aria-valuemin={0} aria-valuemax={max} aria-valuenow={used} aria-label={label}>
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
          <h2 className="st-day-label">{t("billing.your_payments")}</h2>
          <div className="adm-table-wrap">
            <table className="adm-table">
              <thead>
                <tr>
                  <th>{t("billing.col_for")}</th>
                  <th className="adm-cell-right">{t("billing.amount")}</th>
                  <th>{t("billing.trx_id")}</th>
                  <th>{t("billing.col_status")}</th>
                </tr>
              </thead>
              <tbody>
                {history.map((r) => {
                  const st = STATUS_TONE[r.status] ? r.status : "pending";
                  return (
                    <tr key={r.id}>
                      <td className="adm-cell-primary" data-label={t("billing.col_for")}>
                        <span className="adm-person-name">{itemName(r)}</span>
                        <span className="adm-cell-muted" title={fullDate(r.created_at)}> {lang === "bn" ? t("billing.sent_on", { date: d(r.created_at) }) : t("billing.sent_ago", { ago: timeAgo(r.created_at) })}</span>
                      </td>
                      <td className="adm-cell-right tv-num" data-label={t("billing.amount")}>{mo(r.amount, r.currency || "BDT")}</td>
                      <td className="st-pay-mono" data-label={t("billing.trx_id")}>{r.transaction_id}</td>
                      <td data-label={t("billing.col_status")}>
                        <Badge tone={STATUS_TONE[st]}>{t(`billing.status_${st}`)}</Badge>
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
          title={t("billing.cancel_q", { name: confirmCancel.name })}
          onClose={() => setConfirmCancel(null)}
          footer={
            <>
              <Button variant="ghost" onClick={() => setConfirmCancel(null)}>{t("billing.keep_my_plan")}</Button>
              <Button variant="danger" onClick={() => setCancel(confirmCancel, true)} disabled={busy}>{t("billing.cancel_end_term")}</Button>
            </>
          }
        >
          <p>{rich(t("billing.cancel_body"), { date: <strong>{d(confirmCancel.ends_at)}</strong> })}</p>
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
  const { t } = useLang();
  const { d } = useFormat();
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
    showToast(t("billing.joined_toast", { name: data?.name || "" }));
    billingChanged();
  }

  async function leave() {
    const { data: auth } = await supabase.auth.getUser();
    const { error } = await supabase.rpc("remove_licence_seat", { p_licence: leaving.id, p_user: auth.user.id });
    setLeaving(null);
    if (error) return showToast(error.message, "error");
    showToast(t("billing.left_toast", { name: leaving.name }));
    billingChanged();
  }

  if (ent.isStaff) return null;
  return (
    <section className="mp-section" id="school" aria-labelledby="mp-school-h">
      <h2 className="st-day-label" id="mp-school-h">{t("billing.school_or_team")}</h2>
      {ent.licences.map((l) => (
        <div key={l.id} className="mp-school-row">
          <span>{rich(t("billing.seat_at"), { school: <strong>{l.name}</strong>, plan: l.plan, date: d(l.ends_at) })}</span>
          <button type="button" className="adm-btn adm-btn-ghost" onClick={() => setLeaving(l)}>{t("billing.leave")}</button>
        </div>
      ))}
      <form className="mp-school-form" onSubmit={join}>
        <Field label={t("billing.school_code")} help={t("billing.school_code_help")}>
          {(id) => (
            <div className="co-coupon-row">
              <input id={id} className="adm-input st-pay-mono" value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="AB12CD34" maxLength={20} spellCheck={false} />
              <button type="submit" className="adm-btn" disabled={busy || !code.trim() || !isApproved}>{busy ? t("billing.joining") : t("billing.join")}</button>
            </div>
          )}
        </Field>
      </form>
      {leaving && (
        <Dialog
          title={t("billing.leave_q", { name: leaving.name })}
          onClose={() => setLeaving(null)}
          footer={
            <>
              <Button variant="ghost" onClick={() => setLeaving(null)}>{t("billing.stay")}</Button>
              <Button variant="danger" onClick={leave}>{t("billing.leave")}</Button>
            </>
          }
        >
          <p>{t("billing.leave_body")}</p>
        </Dialog>
      )}
    </section>
  );
}
