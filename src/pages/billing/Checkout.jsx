import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { useAuth } from "../../contexts/AuthContext";
import { useEntitlements, billingChanged } from "../../contexts/EntitlementsContext";
import { supabase } from "../../lib/supabase";
import { useCatalog, money, fmtDate, FEATURE_ICONS } from "../../lib/billing";
import { PageHeader, Button, Field, Skeleton, useToast } from "../../components/admin/ui";
import { Stepper, CopyValue, PROOF_TYPES, proofProblem, uploadProof } from "../../components/billing/PayParts";
import Icon from "../../components/Icon";
import "../StudentPages.css";
import "./Billing.css";

const STEPS = ["Review", "Send money", "Confirm", "Done"];

export default function Checkout() {
  const { user, profile } = useAuth();
  const ent = useEntitlements();
  const { catalog } = useCatalog();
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

  const plan = catalog?.plans.find((p) => p.slug === planSlug) || null;
  const approved = profile?.status === "approved";

  const getQuote = useCallback(async () => {
    if (!catalog) return;
    if (planSlug && !plan) {
      setQuoteErr("That plan doesn't exist any more.");
      return;
    }
    if (!planSlug && featureList.length === 0) {
      setQuoteErr("Nothing chosen yet.");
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
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [catalog, planSlug, plan?.id, params.get("features"), interval, currency, coupon]);

  useEffect(() => {
    getQuote();
  }, [getQuote]);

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
        <PageHeader title="Checkout" />
        <div className="adm-notice">Staff accounts already have every feature, so there's nothing to buy. <Link className="adm-link" to="/pricing">See the pricing page</Link> as members see it.</div>
      </>
    );
  }

  const loading = !catalog || (!quote && !quoteErr) || settings === null || pending === undefined;

  return (
    <>
      <PageHeader
        title="Checkout"
        description="Pay by mobile money or the method shown. An admin confirms your payment, usually within a day."
        actions={<Button variant="ghost" to={plan ? "/pricing" : `/pricing/build?interval=${interval}`}>Change</Button>}
      />

      {!approved && profile && (
        <div className="adm-notice adm-notice-warn" style={{ marginBottom: 16 }}>
          Your account is waiting for approval. You can pay once an admin approves it; we'll email you.
        </div>
      )}

      {loading ? (
        <Skeleton height={280} />
      ) : quoteErr ? (
        <div className="adm-notice adm-notice-danger">
          {quoteErr} <Link className="adm-link" to="/pricing">Back to plans</Link>
        </div>
      ) : (
        <>
          <Stepper steps={STEPS} step={step} />

          {step === 0 && (
            <div className="co-grid">
              <section className="st-pay-card co-review">
                <div className="co-item">
                  <div>
                    <div className="st-pay-for">You're getting</div>
                    <h2 className="co-name">{quote.name}</h2>
                    <div className="pr-muted">{interval === "year" ? "Yearly" : "Monthly"}, paid in {currency === "BDT" ? "taka" : "US dollars"}</div>
                  </div>
                  <div className="adm-segment" role="group" aria-label="Billing period">
                    {[["month", "Monthly"], ["year", "Yearly"]].map(([v, l]) => (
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
                      <div><dt>Features on their own</dt><dd>{money(quote.full_price, currency)}</dd></div>
                      <div className="co-save"><dt>Package discount{quote.package_discount_pct ? ` (${Number(quote.package_discount_pct)}%)` : ""}</dt><dd>−{money(quote.package_discount, currency)}</dd></div>
                    </>
                  )}
                  <div><dt>Price</dt><dd>{money(quote.list_price, currency)}</dd></div>
                  {Number(quote.coupon_off) > 0 && (
                    <div className="co-save"><dt>Coupon {quote.coupon_code}</dt><dd>−{money(quote.coupon_off, currency)}</dd></div>
                  )}
                  {Number(quote.credit) > 0 && (
                    <div className="co-save"><dt>Unused days of {quote.replaces?.name}</dt><dd>−{money(quote.credit, currency)}</dd></div>
                  )}
                  <div className="co-total"><dt>To pay now</dt><dd>{money(quote.total, currency)}</dd></div>
                </dl>

                <p className="co-when">
                  <Icon name="clock" size={14} />{" "}
                  {quote.change === "upgrade"
                    ? `Starts as soon as your payment is confirmed and replaces ${quote.replaces?.name}. It runs ${interval === "year" ? "a year" : "30 days"} from that day.`
                    : quote.replaces
                      ? `Starts when ${quote.replaces.name} ends on ${fmtDate(quote.replaces.ends_at)}, and runs ${interval === "year" ? "a year" : "30 days"} from then.`
                      : `Starts as soon as your payment is confirmed and runs ${interval === "year" ? "a year" : "30 days"}.`}
                </p>

                <form
                  className="co-coupon"
                  onSubmit={(e) => {
                    e.preventDefault();
                    setCoupon(couponInput.trim());
                  }}
                >
                  <Field label="Coupon code">
                    {(id) => (
                      <div className="co-coupon-row">
                        <input id={id} className="adm-input" value={couponInput} onChange={(e) => setCouponInput(e.target.value.toUpperCase())} placeholder="Optional" autoCapitalize="characters" spellCheck={false} />
                        <button type="submit" className="adm-btn" disabled={!couponInput.trim() && !coupon}>
                          {!couponInput.trim() && coupon ? "Remove" : "Apply"}
                        </button>
                      </div>
                    )}
                  </Field>
                  {quote.coupon_error && <p className="fg-err">{quote.coupon_error}</p>}
                  {quote.coupon_code && !quote.coupon_error && <p className="co-ok">Coupon {quote.coupon_code} applied.</p>}
                </form>

                {pending ? (
                  <div className="adm-notice adm-notice-warn">
                    Your payment for <strong>{pending.plan_name}</strong> ({money(pending.amount, pending.currency)}) is waiting for an admin to
                    confirm it. You can start another once it's done. <Link className="adm-link" to="/my-plan">See My plan</Link>
                  </div>
                ) : free ? (
                  <div className="st-pay-actions">
                    <button type="button" className="adm-btn adm-btn-primary" onClick={activateFree} disabled={busy || !approved}>
                      {busy ? "Activating…" : "Activate now, nothing to pay"}
                    </button>
                  </div>
                ) : !ready ? (
                  <div className="adm-notice adm-notice-warn">
                    {currency === "USD"
                      ? <>Paying in US dollars isn't set up yet. <button type="button" className="adm-link co-linkbtn" onClick={() => setParam("currency", "BDT")}>Pay in taka instead</button>.</>
                      : "Payments aren't set up yet. Please check back soon."}
                  </div>
                ) : (
                  <div className="st-pay-actions">
                    <button type="button" className="adm-btn adm-btn-primary" onClick={() => { setStep(1); window.scrollTo({ top: 0 }); }} disabled={!approved}>
                      Continue to payment
                    </button>
                  </div>
                )}
              </section>

              {quote.better_plan && !plan && (
                <aside className="pb-better co-better">
                  <div className="pb-better-text">
                    <strong>{quote.better_plan.name}</strong> includes everything here for{" "}
                    <strong>{money(quote.better_plan.price, currency)}</strong>.
                  </div>
                  <Button
                    variant="primary"
                    onClick={() => navigate(`/checkout?plan=${catalog.plans.find((p) => p.id === quote.better_plan.plan_id)?.slug}&interval=${interval}&currency=${currency}`)}
                  >
                    Switch to {quote.better_plan.name}
                  </Button>
                </aside>
              )}
            </div>
          )}

          {step === 1 && (
            <SendMoney quote={quote} currency={currency} settings={settings} onBack={() => setStep(0)} onNext={() => setStep(2)} copied={(w) => showToast(`${w} copied`)} />
          )}

          {step === 2 && (
            <ConfirmForm
              quote={quote}
              currency={currency}
              userId={user.id}
              method={currency === "BDT" ? settings.manual_payment_method || "mobile payment" : settings.manual_payment_usd_method}
              rpcArgs={{ p_plan_id: plan?.id || null, p_features: plan ? null : featureList, p_interval: interval, p_currency: currency, p_coupon: coupon || null }}
              onBack={() => setStep(1)}
              onDone={() => {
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
                    <div className="st-next-kicker"><Icon name="check" size={14} /> Active</div>
                    <div className="st-next-title">{quote.name} is yours</div>
                    <div className="st-next-sub">Your coupon covered the whole price. Everything in it is open now.</div>
                  </>
                ) : (
                  <>
                    <div className="st-next-kicker"><Icon name="clock" size={14} /> Waiting for confirmation</div>
                    <div className="st-next-title">We got your payment details</div>
                    <div className="st-next-sub">
                      An admin will match your transaction ID against our account, usually within a day. We've emailed you a copy, and we'll
                      email again when your plan is active.
                    </div>
                  </>
                )}
              </div>
              <Button variant="primary" to="/my-plan">Go to My plan</Button>
            </section>
          )}
        </>
      )}
      {toast}
    </>
  );
}

function SendMoney({ quote, currency, settings, onBack, onNext, copied }) {
  const amount = money(quote.total, currency);
  const digits = String(quote.total);
  if (currency === "USD") {
    const lines = (settings.manual_payment_usd_details || "").split("\n").map((s) => s.trim()).filter(Boolean);
    return (
      <section className="st-pay-card">
        <div className="st-pay-for">Paying for <strong>{quote.name}</strong></div>
        <div className="st-pay-amount">{amount}</div>
        <div className="st-pay-to">
          <div className="st-pay-copy">
            <span className="st-pay-copy-label">Method</span>
            <span className="st-pay-copy-value">{settings.manual_payment_usd_method}</span>
          </div>
          <CopyValue label="Amount (USD)" value={digits} onCopied={copied} />
        </div>
        {lines.length > 0 && (
          <>
            <h3 className="st-pay-h">Send it to</h3>
            <ul className="st-pay-howto">{lines.map((l, i) => <li key={i}>{l}</li>)}</ul>
          </>
        )}
        <div className="st-pay-actions">
          <Button variant="ghost" onClick={onBack}>Back</Button>
          <Button variant="primary" onClick={onNext}>I've sent the money</Button>
        </div>
      </section>
    );
  }
  const steps = (settings.manual_payment_instructions || "").split("\n").map((s) => s.trim()).filter(Boolean);
  const method = settings.manual_payment_method || "Mobile payment";
  return (
    <section className="st-pay-card">
      <div className="st-pay-send">
        <div className="st-pay-send-main">
          <div className="st-pay-for">Paying for <strong>{quote.name}</strong></div>
          <div className="st-pay-amount">{amount}</div>
          <div className="st-pay-to">
            <CopyValue label={`${method} number`} value={settings.manual_payment_number} onCopied={copied} />
            <CopyValue label="Amount" value={digits} onCopied={copied} />
            {settings.manual_payment_account_type && (
              <div className="st-pay-copy">
                <span className="st-pay-copy-label">Account type</span>
                <span className="st-pay-copy-value">{settings.manual_payment_account_type}</span>
              </div>
            )}
          </div>
          {steps.length > 0 && (
            <>
              <h3 className="st-pay-h">How to pay</h3>
              <ol className="st-pay-howto">{steps.map((s, i) => <li key={i}>{s}</li>)}</ol>
            </>
          )}
        </div>
        {settings.manual_payment_qr ? (
          <figure className="st-pay-qr">
            <img src={settings.manual_payment_qr} alt={`${method} QR code for ${settings.manual_payment_number}`} />
            <figcaption>Scan with your {method} app</figcaption>
          </figure>
        ) : null}
      </div>
      <div className="st-pay-actions">
        <Button variant="ghost" onClick={onBack}>Back</Button>
        <Button variant="primary" onClick={onNext}>I've sent the money</Button>
      </div>
    </section>
  );
}

function ConfirmForm({ quote, currency, userId, method, rpcArgs, onBack, onDone }) {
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
      return setError(`The proof couldn't be uploaded: ${up.error.message}. You can submit without it.`);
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
      <div className="st-pay-for">Paying for <strong>{quote.name}</strong>, {money(quote.total, currency)}</div>
      <p className="st-pay-lede">Tell us which payment is yours. An admin matches these details against the {method} account.</p>
      <div className="st-pay-fields">
        <Field label={bdt ? "Number you paid from" : "Account or email you paid from"} help={bdt ? (payer && !payerOk ? "Digits only, like 01712345678." : "The mobile number your payment was sent from.") : "So the admin can find your payment."}>
          {(id) => (
            <input id={id} className="adm-input" type={bdt ? "tel" : "text"} inputMode={bdt ? "tel" : "email"} value={payer} onChange={(e) => setPayer(e.target.value)} placeholder={bdt ? "01712345678" : "name@example.com"} aria-invalid={payer !== "" && !payerOk} required />
          )}
        </Field>
        <Field label="Transaction ID" help={trx && !trxOk ? "Letters and digits only, from your payment message." : `It's in the ${method} confirmation, for example 9C7A2B1XQZ.`}>
          {(id) => (
            <input id={id} className="adm-input st-pay-mono" value={trx} onChange={(e) => setTrx(e.target.value.replace(/\s/g, ""))} placeholder="9C7A2B1XQZ" autoCapitalize="characters" spellCheck={false} aria-invalid={trx !== "" && !trxOk} maxLength={40} required />
          )}
        </Field>
      </div>
      <Field label="Screenshot or PDF of the payment (optional)" help="Helps the admin find your payment faster. PNG, JPG, WebP or PDF, up to 5 MB.">
        {(id) => (
          <label className={`st-pay-file${file ? " st-pay-file-on" : ""}`} htmlFor={id}>
            <Icon name="upload" size={16} />
            <span>{file ? file.name : "Choose a file"}</span>
            <input id={id} type="file" accept={PROOF_TYPES.join(",")} onChange={pickFile} />
          </label>
        )}
      </Field>
      {error && <div className="adm-notice adm-notice-danger" style={{ marginTop: 4 }}>{error}</div>}
      <div className="st-pay-actions">
        <Button variant="ghost" onClick={onBack} disabled={busy}>Back</Button>
        <button type="submit" className="adm-btn adm-btn-primary" disabled={!payerOk || !trxOk || busy}>
          {busy ? "Sending…" : "Send for confirmation"}
        </button>
      </div>
    </form>
  );
}
