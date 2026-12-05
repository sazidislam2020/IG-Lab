import { useEffect, useMemo, useState } from "react";
import { Link, Navigate, useSearchParams } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";
import { useSubscription } from "../hooks/useSubscription";
import { supabase } from "../lib/supabase";
import { PageHeader, Button, Badge, Skeleton, Field, useToast } from "../components/admin/ui";
import { fullDate, timeAgo } from "../components/admin/format";
import Icon from "../components/Icon";
import "./TeacherPages.css";
import "./StudentPages.css";

// No payment gateway yet: the student sends money by mobile payment, then
// tells us the transaction ID. An admin checks it and confirms; emails go
// out at each step (see migration 0026 and the send-emails function).

const MAX_PROOF = 5 * 1024 * 1024;
const PROOF_TYPES = ["image/png", "image/jpeg", "image/webp", "application/pdf"];
const STEPS = ["Choose", "Send money", "Confirm", "Done"];
const STATUS = {
  pending: { tone: "warn", label: "Waiting for confirmation" },
  approved: { tone: "success", label: "Confirmed" },
  rejected: { tone: "danger", label: "Not confirmed" },
};

const taka = (n) => `৳${Number(n).toLocaleString()}`;

function parseFeatures(f) {
  if (Array.isArray(f)) return f;
  try {
    const v = JSON.parse(f || "[]");
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
}

// Plans are bought on /pricing → /checkout now (migration 0028); this page
// stays for certificate payments (/payment?certificate=<courseId>).
export default function PaymentPage() {
  const [params] = useSearchParams();
  if (!params.get("certificate")) return <Navigate to="/my-plan" replace />;
  return <CertificatePayment />;
}

function CertificatePayment() {
  const { user, profile } = useAuth();
  const approved = profile?.status === "approved";
  const [params, setParams] = useSearchParams();
  const certCourseId = params.get("certificate");
  const { subscription, isPaid, loading: subLoading, refresh } = useSubscription(user?.id);

  const [plans, setPlans] = useState(null);
  const [settings, setSettings] = useState(null);
  const [history, setHistory] = useState(null);
  const [certInfo, setCertInfo] = useState(null); // { course, certificate } or { error }
  const [item, setItem] = useState(null); // what is being paid for
  const [step, setStep] = useState(0);
  const [toast, showToast] = useToast();

  async function loadHistory() {
    const { data } = await supabase
      .from("payment_requests")
      .select("id, kind, plan_name, course_id, amount, method, payer_number, transaction_id, status, admin_note, created_at, reviewed_at, courses(title)")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false });
    setHistory(data || []);
  }

  useEffect(() => {
    if (!user?.id) return;
    supabase
      .from("site_pricing_plans")
      .select("*")
      .eq("is_active", true)
      .order("sort_order")
      .then(({ data }) => setPlans(data || []));
    supabase
      .from("site_settings")
      .select("setting_key, setting_value")
      .eq("category", "payments")
      .then(({ data }) => setSettings(Object.fromEntries((data || []).map((r) => [r.setting_key, r.setting_value || ""]))));
    loadHistory();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);

  // Paying for a certificate: /payment?certificate=<courseId>
  useEffect(() => {
    if (!certCourseId || !user?.id) {
      setCertInfo(null);
      return;
    }
    let cancelled = false;
    Promise.all([
      supabase.from("courses").select("id, title, certificate_price").eq("id", certCourseId).maybeSingle(),
      supabase.from("certificates").select("id, locked").eq("course_id", certCourseId).eq("user_id", user.id).maybeSingle(),
    ]).then(([c, cert]) => {
      if (cancelled) return;
      const course = c.data;
      if (!course) return setCertInfo({ error: "That course doesn't exist." });
      if (!cert.data) return setCertInfo({ error: `Finish "${course.title}" first to earn its certificate.` });
      if (!cert.data.locked) return setCertInfo({ error: `Your certificate for "${course.title}" is already unlocked.`, course });
      setCertInfo({ course, certificate: cert.data });
      setItem({
        kind: "certificate",
        course_id: course.id,
        label: `Certificate for ${course.title}`,
        amountText: taka(course.certificate_price),
      });
      setStep(1);
    });
    return () => {
      cancelled = true;
    };
  }, [certCourseId, user?.id]);

  const pendingPlan = history?.find((r) => r.kind === "plan" && r.status === "pending");
  const pendingThisCert = certCourseId && history?.find((r) => r.kind === "certificate" && r.course_id === certCourseId && r.status === "pending");
  const ready = settings && settings.manual_payment_number?.trim();

  function choosePlan(plan) {
    setItem({ kind: "plan", plan_name: plan.name, label: `${plan.name} plan`, amountText: plan.price, period: plan.period });
    setStep(1);
    window.scrollTo({ top: 0 });
  }

  function startOver() {
    setItem(null);
    setStep(0);
    if (certCourseId) setParams({});
  }

  const loading = !plans || !settings || !history || subLoading || (certCourseId && !certInfo);

  return (
    <>
      <PageHeader
        title={certCourseId ? "Unlock your certificate" : "Plans and payments"}
        description="Pay by mobile money. An admin confirms your payment, usually within a day, and we email you at each step."
      />

      {!approved && profile && (
        <div className="adm-notice adm-notice-warn" style={{ marginBottom: 16 }}>
          Your account is waiting for approval. You can pay once an admin approves it; we'll email you.
        </div>
      )}

      {loading ? (
        <>
          <Skeleton height={48} style={{ marginBottom: 16 }} />
          <div className="st-pay-plans">
            {[0, 1, 2].map((i) => <Skeleton key={i} height={220} />)}
          </div>
        </>
      ) : (
        <>
          {step > 0 && step < 3 && <Stepper step={step} />}

          {step === 0 && (
            <>
              <div className={`st-plan${isPaid ? " st-plan-paid" : ""}`}>
                <span>
                  {isPaid ? (
                    <>
                      You're on <strong>{subscription.plan_name}</strong>
                      {subscription.expires_at ? `, active until ${new Date(subscription.expires_at).toLocaleDateString()}` : ""}.
                    </>
                  ) : (
                    <>You're on the free <strong>Explorer</strong> plan. Paid plans open every module.</>
                  )}
                </span>
              </div>

              {certInfo?.error && (
                <div className="adm-notice" style={{ marginBottom: 16 }}>
                  {certInfo.error} <Link className="adm-link" to="/payment" onClick={startOver}>See plans</Link>
                </div>
              )}

              {pendingPlan && (
                <div className="adm-notice adm-notice-warn" style={{ marginBottom: 16 }}>
                  Your payment for <strong>{pendingPlan.plan_name}</strong> ({taka(pendingPlan.amount)}) is waiting for an admin to confirm it. You can't start another plan payment until then.
                </div>
              )}

              {!ready && (
                <div className="adm-notice adm-notice-warn" style={{ marginBottom: 16 }}>
                  Payments aren't set up yet. Please check back soon.
                </div>
              )}

              <div className="st-pay-plans">
                {plans.map((p) => {
                  const current = isPaid ? subscription?.plan_name === p.name : p.name === "Explorer";
                  const free = p.name === "Explorer" || !/\d/.test(p.price || "");
                  return (
                    <article key={p.id} className={`st-pay-plan${p.is_popular ? " st-pay-plan-popular" : ""}`}>
                      <div className="st-pay-plan-head">
                        <h2 className="st-pay-plan-name">{p.name}</h2>
                        {p.is_popular && <Badge tone="info">Most chosen</Badge>}
                      </div>
                      <div className="st-pay-plan-price">
                        <span>{p.price}</span>
                        {p.period && <span className="st-pay-plan-period">{p.period}</span>}
                      </div>
                      <ul className="st-pay-plan-features">
                        {parseFeatures(p.features).map((f, i) => (
                          <li key={i}><Icon name="check" size={14} /> {f}</li>
                        ))}
                      </ul>
                      <div className="st-pay-plan-foot">
                        {current ? (
                          <Badge tone="success">Your plan</Badge>
                        ) : free ? (
                          <span className="adm-cell-muted">{p.name === "Explorer" ? "Free for everyone" : "Contact us"}</span>
                        ) : (
                          <Button
                            variant={p.is_popular ? "primary" : "secondary"}
                            onClick={() => choosePlan(p)}
                            disabled={!approved || !ready || !!pendingPlan}
                          >
                            Pay {p.price}
                          </Button>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
            </>
          )}

          {step === 1 && item && (
            pendingThisCert ? (
              <div className="adm-notice adm-notice-warn">
                Your payment for this certificate is already waiting for an admin to confirm it. We'll email you when it's done.
              </div>
            ) : !ready ? (
              <div className="adm-notice adm-notice-warn">Payments aren't set up yet. Please check back soon.</div>
            ) : (
              <SendMoney item={item} settings={settings} onBack={startOver} onNext={() => setStep(2)} copied={(what) => showToast(`${what} copied`)} />
            )
          )}

          {step === 2 && item && (
            <ConfirmForm
              item={item}
              userId={user.id}
              method={settings.manual_payment_method || "mobile payment"}
              onBack={() => setStep(1)}
              onDone={() => {
                setStep(3);
                loadHistory();
                refresh();
                window.scrollTo({ top: 0 });
              }}
            />
          )}

          {step === 3 && item && (
            <section className="st-next st-pay-done">
              <div className="st-next-text">
                <div className="st-next-kicker"><Icon name="clock" size={14} /> Waiting for confirmation</div>
                <div className="st-next-title">We got your payment details</div>
                <div className="st-next-sub">
                  An admin will match your transaction ID against our {settings.manual_payment_method || "payment"} account, usually within a day.
                  We've emailed you a copy, and we'll email again when {item.kind === "certificate" ? "your certificate is unlocked" : "your plan is active"}.
                </div>
              </div>
              <Button variant="primary" to={item.kind === "certificate" && item.course_id ? `/courses/${item.course_id}` : "/dashboard"}>
                {item.kind === "certificate" ? "Back to the course" : "Back to home"}
              </Button>
            </section>
          )}

          <History rows={history} />
        </>
      )}
      {toast}
    </>
  );
}

function Stepper({ step }) {
  return (
    <ol className="st-pay-steps" aria-label="Payment steps">
      {STEPS.map((s, i) => (
        <li key={s} className={i < step ? "st-pay-step-done" : i === step ? "st-pay-step-on" : ""} aria-current={i === step ? "step" : undefined}>
          <span className="st-pay-step-num">{i < step ? <Icon name="check" size={12} /> : i + 1}</span>
          {s}
        </li>
      ))}
    </ol>
  );
}

function CopyValue({ label, value, onCopied }) {
  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      onCopied(label);
    } catch {
      /* clipboard blocked; the value is still selectable */
    }
  }
  return (
    <div className="st-pay-copy">
      <span className="st-pay-copy-label">{label}</span>
      <span className="st-pay-copy-value">{value}</span>
      <button type="button" className="adm-btn adm-btn-ghost adm-btn-icon" onClick={copy} aria-label={`Copy ${label.toLowerCase()}`} title="Copy">
        <Icon name="copy" size={15} />
      </button>
    </div>
  );
}

function SendMoney({ item, settings, onBack, onNext, copied }) {
  const steps = (settings.manual_payment_instructions || "").split("\n").map((s) => s.trim()).filter(Boolean);
  const amountDigits = (item.amountText || "").replace(/[^0-9.]/g, "");
  const method = settings.manual_payment_method || "Mobile payment";
  return (
    <section className="st-pay-card">
      <div className="st-pay-send">
        <div className="st-pay-send-main">
          <div className="st-pay-for">Paying for <strong>{item.label}</strong></div>
          <div className="st-pay-amount">{item.amountText}{item.period && <span className="st-pay-plan-period"> {item.period}</span>}</div>

          <div className="st-pay-to">
            <CopyValue label={`${method} number`} value={settings.manual_payment_number} onCopied={copied} />
            {amountDigits && <CopyValue label="Amount" value={amountDigits} onCopied={copied} />}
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
              <ol className="st-pay-howto">
                {steps.map((s, i) => <li key={i}>{s}</li>)}
              </ol>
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

function ConfirmForm({ item, userId, method, onBack, onDone }) {
  const [payer, setPayer] = useState("");
  const [trx, setTrx] = useState("");
  const [file, setFile] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const payerOk = /^\+?[0-9]{8,15}$/.test(payer.replace(/[\s-]/g, ""));
  const trxOk = /^[A-Za-z0-9]{6,40}$/.test(trx.trim());

  function pickFile(e) {
    const f = e.target.files?.[0] || null;
    setError("");
    if (f && !PROOF_TYPES.includes(f.type)) {
      setError("The proof must be a PNG, JPG, WebP image or a PDF.");
      e.target.value = "";
      return setFile(null);
    }
    if (f && f.size > MAX_PROOF) {
      setError("The proof must be 5 MB or smaller.");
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
    let proofPath = null;
    if (file) {
      const ext = file.type === "application/pdf" ? "pdf" : file.type.split("/")[1].replace("jpeg", "jpg");
      proofPath = `${userId}/${crypto.randomUUID()}.${ext}`;
      const { error: upErr } = await supabase.storage.from("payment-proofs").upload(proofPath, file, { contentType: file.type });
      if (upErr) {
        setBusy(false);
        setError(`The proof couldn't be uploaded: ${upErr.message}. You can submit without it.`);
        return;
      }
    }
    const { error: rpcErr } = await supabase.rpc("submit_payment_request", {
      p_kind: item.kind,
      p_plan_name: item.plan_name || null,
      p_course_id: item.course_id || null,
      p_payer_number: payer,
      p_transaction_id: trx.trim(),
      p_proof_path: proofPath,
    });
    setBusy(false);
    if (rpcErr) {
      setError(rpcErr.message);
      return;
    }
    onDone();
  }

  return (
    <form className="st-pay-card" onSubmit={submit} noValidate>
      <div className="st-pay-for">Paying for <strong>{item.label}</strong>, {item.amountText}</div>
      <p className="st-pay-lede">Tell us which payment is yours. An admin matches these details against the {method} account.</p>

      <div className="st-pay-fields">
        <Field label={`Number you paid from`} help={payer && !payerOk ? "Digits only, like 01712345678." : "The mobile number your payment was sent from."}>
          {(id) => (
            <input
              id={id}
              className="adm-input"
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              value={payer}
              onChange={(e) => setPayer(e.target.value)}
              placeholder="01712345678"
              aria-invalid={payer !== "" && !payerOk}
              required
            />
          )}
        </Field>
        <Field label="Transaction ID" help={trx && !trxOk ? "Letters and digits only, from your payment message." : `It's in the ${method} confirmation message, for example 9C7A2B1XQZ.`}>
          {(id) => (
            <input
              id={id}
              className="adm-input st-pay-mono"
              value={trx}
              onChange={(e) => setTrx(e.target.value.replace(/\s/g, ""))}
              placeholder="9C7A2B1XQZ"
              autoCapitalize="characters"
              spellCheck={false}
              aria-invalid={trx !== "" && !trxOk}
              maxLength={40}
              required
            />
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

function History({ rows }) {
  const list = useMemo(() => rows || [], [rows]);
  if (!list.length) return null;
  return (
    <section className="st-pay-history">
      <h2 className="st-day-label">Your payments</h2>
      <div className="adm-table-wrap">
        <table className="adm-table">
          <thead>
            <tr>
              <th>For</th>
              <th className="adm-cell-right">Amount</th>
              <th>Transaction ID</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {list.map((r) => {
              const s = STATUS[r.status] || STATUS.pending;
              return (
                <tr key={r.id}>
                  <td className="adm-cell-primary" data-label="For">
                    <span className="adm-person-name">{r.kind === "plan" ? `${r.plan_name} plan` : `Certificate, ${r.courses?.title || "course"}`}</span>
                    <span className="adm-cell-muted" title={fullDate(r.created_at)}> Sent {timeAgo(r.created_at)}</span>
                  </td>
                  <td className="adm-cell-right tv-num" data-label="Amount">{taka(r.amount)}</td>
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
      {list.some((r) => r.status === "rejected") && (
        <p className="adm-help" style={{ marginTop: 8 }}>
          If a payment wasn't confirmed, check the transaction ID and send it again, or reply to the email we sent.
        </p>
      )}
    </section>
  );
}
