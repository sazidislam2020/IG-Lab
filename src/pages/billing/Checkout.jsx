import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { useAuth } from "../../contexts/AuthContext";
import { useEntitlements, billingChanged } from "../../contexts/EntitlementsContext";
import { supabase } from "../../lib/supabase";
import { useCatalog, money, FEATURE_ICONS } from "../../lib/billing";
import { useLang } from "../../i18n/LanguageContext";
import { track } from "../../lib/analytics";
import { PageHeader, Button, Field, Skeleton, useToast } from "../../components/admin/ui";
import { Stepper, CopyValue, PROOF_TYPES, proofProblem, uploadProof } from "../../components/billing/PayParts";
import Icon from "../../components/Icon";
import { rich } from "./Pricing";
import "../StudentPages.css";
import "./Billing.css";

/** Money and dates in the current language. */
function useFormat() {
  const { lang, n } = useLang();
  const m = (amount, c) => n(money(amount, c));
  const d = (v) =>
    v ? new Date(v).toLocaleDateString(lang === "bn" ? "bn-BD" : undefined, { day: "numeric", month: "short", year: "numeric" }) : "";
  return { m, d };
}

export default function Checkout() {
  const { user, profile } = useAuth();
  const ent = useEntitlements();
  const { catalog } = useCatalog();
  const { t, n } = useLang();
  const { m, d } = useFormat();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const planSlug = params.get("plan");
  const featureList = (params.get("features") || "").split(",").map((s) => s.trim()).filter(Boolean);
  const interval = params.get("interval") === "year" ? "year" : "month";
  const currency = params.get("currency") === "USD" ? "USD" : "BDT";

  const [quote, setQuote] = useState(null);
  const [quoteErr, setQuoteErr] = useState("");
  const [couponInput, setCouponInput] = useState(params.get("coupon") || "");
  const [coupon, setCoupon] = useState(params.get("coupon") || "");
  const [settings, setSettings] = useState(null);
  const [pending, setPending] = useState(undefined);
  const [step, setStep] = useState(0);
  const [activated, setActivated] = useState(false);
  const [busy, setBusy] = useState(false);
  const [toast, showToast] = useToast();
  const viewed = useRef(false);

  const plan = catalog?.plans.find((p) => p.slug === planSlug) || null;
  const approved = profile?.status === "approved";
  const STEPS = [t("billing.step_review"), t("billing.step_send"), t("billing.step_confirm"), t("billing.step_done")];
  const periodWord = interval === "year" ? t("billing.run_year") : t("billing.run_30");

  const getQuote = useCallback(async () => {
    if (!catalog) return;
    if (planSlug && !plan) {
      setQuoteErr(t("billing.plan_gone"));
      return;
    }
    if (!planSlug && featureList.length === 0) {
      setQuoteErr(t("billing.nothing_chosen"));
      return;
    }
    const { data, error } = await supabase.rpc("quote_subscription", {
      p_plan_id: plan?.id || null,
      p_features: plan ? null : featureList,
      p_interval: interval,
      p_currency: currency,
      p_coupon: coupon || null,
    });
    if (error) {
      setQuoteErr(error.message);
      setQuote(null);
    } else {
      setQuoteErr("");
      setQuote(data);
    }
    // featureList is derived from the URL; the string below is the real dependency.
    // t only changes with the language; it isn't a reason to ask for a new quote.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [catalog, planSlug, plan?.id, params.get("features"), interval, currency, coupon]);

  useEffect(() => {
    getQuote();
  }, [getQuote]);

  // One checkout_view per visit, once the price is known.
  useEffect(() => {
    if (viewed.current || !quote) return;
    viewed.current = true;
    track("checkout_view", { plan: planSlug || "custom", interval, currency, value: Number(quote.total) || 0 });
  }, [quote, planSlug, interval, currency]);

  useEffect(() => {
    if (!user?.id) return;
    supabase
      .from("site_settings")
      .select("setting_key, setting_value")
      .eq("category", "payments")
      .then(({ data }) => setSettings(Object.fromEntries((data || []).map((r) => [r.setting_key, r.setting_value || ""]))));
    supabase
      .from("payment_requests")
      .select("id, plan_name, amount, currency, created_at")
      .eq("user_id", user.id)
      .in("kind", ["plan", "subscription"])
      .eq("status", "pending")
      .limit(1)
      .maybeSingle()
      .then(({ data }) => setPending(data || null));
  }, [user?.id]);

  function setParam(k, v) {
    const next = new URLSearchParams(params);
    next.set(k, v);
    setParams(next, { replace: true });
  }

  const ready = settings && (currency === "BDT" ? settings.manual_payment_number?.trim() : settings.manual_payment_usd_method?.trim());
  const free = quote && Number(quote.total) <= 0;

  async function activateFree() {
    setBusy(true);
    const { error } = await supabase.rpc("submit_subscription_payment", {
      p_plan_id: plan?.id || null,
      p_features: plan ? null : featureList,
      p_interval: interval,
      p_currency: currency,
      p_coupon: coupon || null,
      p_payer: "",
      p_transaction_id: "",
      p_proof_path: null,
    });
    setBusy(false);
    if (error) return showToast(error.message, "error");
    billingChanged();
    setActivated(true);
    setStep(3);
  }

  if (ent.isStaff) {
    return (
      <>
        <PageHeader title={t("billing.checkout")} />
        <div className="adm-notice">
          {rich(t("billing.staff_checkout"), { link: <Link className="adm-link" to="/pricing">{t("billing.staff_checkout_link")}</Link> })}
        </div>
      </>
    );
  }

  const loading = !catalog || (!quote && !quoteErr) || settings === null || pending === undefined;

  return (
    <>
      <PageHeader
        title={t("billing.checkout")}
        description={t("billing.checkout_desc")}
        actions={<Button variant="ghost" to={plan ? "/pricing" : `/pricing/build?interval=${interval}`}>{t("billing.change")}</Button>}
      />

      {!approved && profile && (
        <div className="adm-notice adm-notice-warn" style={{ marginBottom: 16 }}>{t("billing.not_approved")}</div>
      )}

      {loading ? (
        <Skeleton height={280} />
      ) : quoteErr ? (
        <div className="adm-notice adm-notice-danger">
          {quoteErr} <Link className="adm-link" to="/pricing">{t("billing.back_to_plans")}</Link>
        </div>
      ) : (
        <>
          <Stepper steps={STEPS} step={step} />

          {step === 0 && (
            <div className="co-grid">
              <section className="st-pay-card co-review">
                <div className="co-item">
                  <div>
                    <div className="st-pay-for">{t("billing.youre_getting")}</div>
                    <h2 className="co-name">{quote.name}</h2>
                    <div className="pr-muted">
                      {t(interval === "year" ? "billing.paid_yearly_in" : "billing.paid_monthly_in", {
                        cur: currency === "BDT" ? t("billing.taka") : t("billing.usd"),
                      })}
                    </div>
                  </div>
                  <div className="adm-segment" role="group" aria-label={t("billing.billing_period")}>
                    {[["month", t("billing.monthly")], ["year", t("billing.yearly")]].map(([v, l]) => (
                      <button key={v} type="button" className={`adm-segment-btn${interval === v ? " adm-segment-btn-active" : ""}`} aria-pressed={interval === v} onClick={() => setParam("interval", v)}>
                        {l}
                      </button>
                    ))}
                  </div>
                </div>
                <ul className="co-feats">
                  {(quote.features || []).map((k) => {
                    const f = catalog.features.find((x) => x.key === k);
                    return (
                      <li key={k}>
                        <Icon name={FEATURE_ICONS[k] || "check"} size={15} /> {f?.name || k}
                      </li>
                    );
                  })}
                </ul>

                <dl className="co-lines">
                  {Number(quote.package_discount) > 0 && (
                    <>
                      <div><dt>{t("billing.features_alone")}</dt><dd>{m(quote.full_price, currency)}</dd></div>
                      <div className="co-save">
                        <dt>{t("billing.pkg_discount")}{quote.package_discount_pct ? ` (${n(Number(quote.package_discount_pct))}%)` : ""}</dt>
                        <dd>−{m(quote.package_discount, currency)}</dd>
                      </div>
                    </>
                  )}
                  <div><dt>{t("billing.price")}</dt><dd>{m(quote.list_price, currency)}</dd></div>
                  {Number(quote.coupon_off) > 0 && (
                    <div className="co-save"><dt>{t("billing.coupon_x", { code: quote.coupon_code })}</dt><dd>−{m(quote.coupon_off, currency)}</dd></div>
                  )}
                  {Number(quote.credit) > 0 && (
                    <div className="co-save"><dt>{t("billing.unused_days", { name: quote.replaces?.name })}</dt><dd>−{m(quote.credit, currency)}</dd></div>
                  )}
                  <div className="co-total"><dt>{t("billing.to_pay_now")}</dt><dd>{m(quote.total, currency)}</dd></div>
                </dl>

                <p className="co-when">
                  <Icon name="clock" size={14} />{" "}
                  {quote.change === "upgrade"
                    ? t("billing.when_upgrade", { name: quote.replaces?.name, period: periodWord })
                    : quote.replaces
                      ? t("billing.when_after", { name: quote.replaces.name, date: d(quote.replaces.ends_at), period: periodWord })
                      : t("billing.when_now", { period: periodWord })}
                </p>

                <form
                  className="co-coupon"
                  onSubmit={(e) => {
                    e.preventDefault();
                    setCoupon(couponInput.trim());
                  }}
                >
                  <Field label={t("billing.coupon_code")}>
                    {(id) => (
                      <div className="co-coupon-row">
                        <input id={id} className="adm-input" value={couponInput} onChange={(e) => setCouponInput(e.target.value.toUpperCase())} placeholder={t("billing.optional")} autoCapitalize="characters" spellCheck={false} />
                        <button type="submit" className="adm-btn" disabled={!couponInput.trim() && !coupon}>
                          {!couponInput.trim() && coupon ? t("billing.remove") : t("billing.apply")}
                        </button>
                      </div>
                    )}
                  </Field>
                  {quote.coupon_error && <p className="fg-err">{quote.coupon_error}</p>}
                  {quote.coupon_code && !quote.coupon_error && <p className="co-ok">{t("billing.coupon_applied", { code: quote.coupon_code })}</p>}
                </form>

                {pending ? (
                  <div className="adm-notice adm-notice-warn">
                    {rich(t("billing.pending_other"), {
                      name: <strong>{pending.plan_name}</strong>,
                      amount: m(pending.amount, pending.currency),
                      link: <Link className="adm-link" to="/my-plan">{t("billing.see_my_plan")}</Link>,
                    })}
                  </div>
                ) : free ? (
                  <div className="st-pay-actions">
                    <button type="button" className="adm-btn adm-btn-primary" onClick={activateFree} disabled={busy || !approved}>
                      {busy ? t("billing.activating") : t("billing.activate_free")}
                    </button>
                  </div>
                ) : !ready ? (
                  <div className="adm-notice adm-notice-warn">
                    {currency === "USD" ? (
                      <>
                        {t("billing.usd_not_ready")}{" "}
                        <button type="button" className="adm-link co-linkbtn" onClick={() => setParam("currency", "BDT")}>{t("billing.pay_in_taka")}</button>
                      </>
                    ) : (
                      t("billing.pay_not_ready")
                    )}
                  </div>
                ) : (
                  <div className="st-pay-actions">
                    <button type="button" className="adm-btn adm-btn-primary" onClick={() => { setStep(1); window.scrollTo({ top: 0 }); }} disabled={!approved}>
                      {t("billing.continue_to_pay")}
                    </button>
                  </div>
                )}
              </section>

              {quote.better_plan && !plan && (
                <aside className="pb-better co-better">
                  <div className="pb-better-text">
                    {rich(t("billing.better_checkout"), {
                      plan: <strong>{quote.better_plan.name}</strong>,
                      price: <strong>{m(quote.better_plan.price, currency)}</strong>,
                    })}
                  </div>
                  <Button
                    variant="primary"
                    onClick={() => navigate(`/checkout?plan=${catalog.plans.find((p) => p.id === quote.better_plan.plan_id)?.slug}&interval=${interval}&currency=${currency}`)}
                  >
                    {t("billing.switch_to", { name: quote.better_plan.name })}
                  </Button>
                </aside>
              )}
            </div>
          )}

          {step === 1 && (
            <SendMoney quote={quote} currency={currency} settings={settings} onBack={() => setStep(0)} onNext={() => setStep(2)} copied={(w) => showToast(t("billing.x_copied", { x: w }))} />
          )}

          {step === 2 && (
            <ConfirmForm
              quote={quote}
              currency={currency}
              userId={user.id}
              method={currency === "BDT" ? settings.manual_payment_method || t("billing.mobile_payment") : settings.manual_payment_usd_method}
              rpcArgs={{ p_plan_id: plan?.id || null, p_features: plan ? null : featureList, p_interval: interval, p_currency: currency, p_coupon: coupon || null }}
              onBack={() => setStep(1)}
              onDone={() => {
                track("payment_submitted", { value: Number(quote.total) || 0, currency, plan: planSlug || "custom" });
                setStep(3);
                billingChanged();
                window.scrollTo({ top: 0 });
              }}
            />
          )}

          {step === 3 && (
            <section className="st-next st-pay-done">
              <div className="st-next-text">
                {activated ? (
                  <>
                    <div className="st-next-kicker"><Icon name="check" size={14} /> {t("billing.active")}</div>
                    <div className="st-next-title">{t("billing.is_yours", { name: quote.name })}</div>
                    <div className="st-next-sub">{t("billing.coupon_covered")}</div>
                  </>
                ) : (
                  <>
                    <div className="st-next-kicker"><Icon name="clock" size={14} /> {t("billing.waiting_confirm")}</div>
                    <div className="st-next-title">{t("billing.got_details")}</div>
                    <div className="st-next-sub">{t("billing.got_details_sub")}</div>
                  </>
                )}
              </div>
              <Button variant="primary" to="/my-plan">{t("billing.go_my_plan")}</Button>
            </section>
          )}
        </>
      )}
      {toast}
    </>
  );
}

/** Which menu item to pick in the bKash / Nagad app for this account type. */
function walletInfo(method, accountType) {
  const name = (method || "").toLowerCase();
  const merchant = /merchant/i.test(accountType || "");
  if (name.includes("bkash")) return { ussd: "*247#", option: merchant ? "Payment" : "Send Money" };
  if (name.includes("nagad")) return { ussd: "*167#", option: merchant ? "Merchant Pay" : "Send Money" };
  if (name.includes("rocket")) return { ussd: "*322#", option: merchant ? "Merchant Pay" : "Send Money" };
  return { ussd: "", option: merchant ? "Payment" : "Send Money" };
}

function SendMoney({ quote, currency, settings, onBack, onNext, copied }) {
  const { t, lang } = useLang();
  const { m } = useFormat();
  const amount = m(quote.total, currency);
  const digits = String(quote.total);
  const payingFor = rich(t("billing.paying_for"), { name: <strong>{quote.name}</strong> });
  if (currency === "USD") {
    const lines = (settings.manual_payment_usd_details || "").split("\n").map((s) => s.trim()).filter(Boolean);
    return (
      <section className="st-pay-card">
        <div className="st-pay-for">{payingFor}</div>
        <div className="st-pay-amount">{amount}</div>
        <div className="st-pay-to">
          <div className="st-pay-copy">
            <span className="st-pay-copy-label">{t("billing.method")}</span>
            <span className="st-pay-copy-value">{settings.manual_payment_usd_method}</span>
          </div>
          <CopyValue label={t("billing.amount_usd")} value={digits} onCopied={copied} />
        </div>
        {lines.length > 0 && (
          <>
            <h3 className="st-pay-h">{t("billing.send_it_to")}</h3>
            <ul className="st-pay-howto">{lines.map((l, i) => <li key={i}>{l}</li>)}</ul>
          </>
        )}
        <div className="st-pay-actions">
          <Button variant="ghost" onClick={onBack}>{t("billing.back")}</Button>
          <Button variant="primary" onClick={onNext}>{t("billing.ive_sent")}</Button>
        </div>
      </section>
    );
  }
  const ownSteps = (settings.manual_payment_instructions || "").split("\n").map((s) => s.trim()).filter(Boolean);
  const method = settings.manual_payment_method || t("billing.mobile_payment");
  const wallet = walletInfo(settings.manual_payment_method, settings.manual_payment_account_type);
  // Our own steps, in the reader's language. In English the admin's own
  // instructions (Site settings) win when they are set; in Bangla ours come
  // first and the admin's text is kept under a "details" toggle.
  const vars = { method, number: settings.manual_payment_number, amount, option: wallet.option, ussd: wallet.ussd };
  const genericSteps = [
    t(wallet.ussd ? "billing.pay_step_open_ussd" : "billing.pay_step_open", vars),
    t("billing.pay_step_option", vars),
    t("billing.pay_step_number", vars),
    t("billing.pay_step_amount", vars),
    t("billing.pay_step_ref"),
    t("billing.pay_step_pin"),
    t("billing.pay_step_trx"),
  ];
  const steps = lang === "en" && ownSteps.length > 0 ? ownSteps : genericSteps;
  return (
    <section className="st-pay-card">
      <div className="st-pay-send">
        <div className="st-pay-send-main">
          <div className="st-pay-for">{payingFor}</div>
          <div className="st-pay-amount">{amount}</div>
          <div className="st-pay-to">
            <CopyValue label={t("billing.number_label", { method })} value={settings.manual_payment_number} onCopied={copied} />
            <CopyValue label={t("billing.amount")} value={digits} onCopied={copied} />
            {settings.manual_payment_account_type && (
              <div className="st-pay-copy">
                <span className="st-pay-copy-label">{t("billing.account_type")}</span>
                <span className="st-pay-copy-value">{settings.manual_payment_account_type}</span>
              </div>
            )}
          </div>
          <h3 className="st-pay-h">{t("billing.how_to_pay")}</h3>
          <ol className="st-pay-howto">{steps.map((s, i) => <li key={i}>{s}</li>)}</ol>
          {lang !== "en" && ownSteps.length > 0 && (
            <details className="co-own-steps">
              <summary>{t("billing.admin_steps")}</summary>
              <ol className="st-pay-howto" lang="en">{ownSteps.map((s, i) => <li key={i}>{s}</li>)}</ol>
            </details>
          )}
          <p className="co-exact">{t("billing.exact_amount", { amount })}</p>
        </div>
        {settings.manual_payment_qr ? (
          <figure className="st-pay-qr">
            <img src={settings.manual_payment_qr} alt={t("billing.qr_alt", { method, number: settings.manual_payment_number })} />
            <figcaption>{t("billing.qr_caption", { method })}</figcaption>
          </figure>
        ) : null}
      </div>
      <div className="st-pay-actions">
        <Button variant="ghost" onClick={onBack}>{t("billing.back")}</Button>
        <Button variant="primary" onClick={onNext}>{t("billing.ive_sent")}</Button>
      </div>
    </section>
  );
}

function ConfirmForm({ quote, currency, userId, method, rpcArgs, onBack, onDone }) {
  const { t } = useLang();
  const { m } = useFormat();
  const [payer, setPayer] = useState("");
  const [trx, setTrx] = useState("");
  const [file, setFile] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const bdt = currency === "BDT";
  const payerOk = bdt ? /^\+?[0-9]{8,15}$/.test(payer.replace(/[\s-]/g, "")) : payer.trim().length >= 3;
  const trxOk = /^[A-Za-z0-9-]{6,40}$/.test(trx.trim());

  function pickFile(e) {
    const f = e.target.files?.[0] || null;
    const problem = proofProblem(f);
    setError(problem);
    if (problem) {
      e.target.value = "";
      return setFile(null);
    }
    setFile(f);
  }

  async function submit(e) {
    e.preventDefault();
    if (!payerOk || !trxOk || busy) return;
    setBusy(true);
    setError("");
    const up = await uploadProof(userId, file);
    if (up.error) {
      setBusy(false);
      return setError(t("billing.proof_upload_failed", { msg: up.error.message }));
    }
    const { error: rpcErr } = await supabase.rpc("submit_subscription_payment", {
      ...rpcArgs,
      p_payer: payer,
      p_transaction_id: trx.trim(),
      p_proof_path: up.path,
    });
    setBusy(false);
    if (rpcErr) return setError(rpcErr.message);
    onDone();
  }

  return (
    <form className="st-pay-card" onSubmit={submit} noValidate>
      <div className="st-pay-for">
        {rich(t("billing.paying_for_amount"), { name: <strong>{quote.name}</strong>, amount: m(quote.total, currency) })}
      </div>
      <p className="st-pay-lede">{t("billing.confirm_lede", { method })}</p>
      <div className="st-pay-fields">
        <Field
          label={bdt ? t("billing.payer_number") : t("billing.payer_account")}
          help={bdt ? (payer && !payerOk ? t("billing.payer_number_bad") : t("billing.payer_number_help")) : t("billing.payer_account_help")}
        >
          {(id) => (
            <input id={id} className="adm-input" type={bdt ? "tel" : "text"} inputMode={bdt ? "tel" : "email"} value={payer} onChange={(e) => setPayer(e.target.value)} placeholder={bdt ? "01712345678" : "name@example.com"} aria-invalid={payer !== "" && !payerOk} required />
          )}
        </Field>
        <Field label={t("billing.trx_id")} help={trx && !trxOk ? t("billing.trx_bad") : t("billing.trx_help", { method })}>
          {(id) => (
            <input id={id} className="adm-input st-pay-mono" value={trx} onChange={(e) => setTrx(e.target.value.replace(/\s/g, ""))} placeholder="9C7A2B1XQZ" autoCapitalize="characters" spellCheck={false} aria-invalid={trx !== "" && !trxOk} maxLength={40} required />
          )}
        </Field>
      </div>
      <Field label={t("billing.proof_label")} help={t("billing.proof_help")}>
        {(id) => (
          <label className={`st-pay-file${file ? " st-pay-file-on" : ""}`} htmlFor={id}>
            <Icon name="upload" size={16} />
            <span>{file ? file.name : t("billing.choose_file")}</span>
            <input id={id} type="file" accept={PROOF_TYPES.join(",")} onChange={pickFile} />
          </label>
        )}
      </Field>
      {error && <div className="adm-notice adm-notice-danger" style={{ marginTop: 4 }}>{error}</div>}
      <div className="st-pay-actions">
        <Button variant="ghost" onClick={onBack} disabled={busy}>{t("billing.back")}</Button>
        <button type="submit" className="adm-btn adm-btn-primary" disabled={!payerOk || !trxOk || busy}>
          {busy ? t("billing.sending") : t("billing.send_for_confirm")}
        </button>
      </div>
    </form>
  );
}
