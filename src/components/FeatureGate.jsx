// Locks a page or a part of one behind a feature, with a clear way to
// get it: the cheapest plan that has it, a free trial when there is one,
// and the pricing page. The server applies the same rules (0028).
import { useState } from "react";
import { track } from "../lib/analytics";
import { Link, useNavigate } from "react-router-dom";
import { useEntitlements, billingChanged } from "../contexts/EntitlementsContext";
import { useAuth } from "../contexts/AuthContext";
import { supabase } from "../lib/supabase";
import { useCatalog, cheapestPlanWith, money, savedCurrency, FEATURE_ICONS } from "../lib/billing";
import Icon from "./Icon";
import "./FeatureGate.css";
import LogoLoader from "./brand/LogoLoader";

const FALLBACK_NAMES = {
  courses: "Courses",
  code_lab: "Code Lab",
  data_lab: "Data Lab",
  robot_lab: "Robot Lab",
  live_classes: "Live classes",
  certificates: "Free certificates",
};

/**
 * <UpgradeCard feature="robot_lab" title? message? />
 * The prompt on its own, for inline use (a limit reached, a locked part).
 */
export function UpgradeCard({ feature, title, message, compact = false, onClose }) {
  const { catalog } = useCatalog();
  const { trial, isStaff } = useEntitlements();
  const { isApproved } = useAuth();
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const currency = savedCurrency();

  const f = catalog?.features.find((x) => x.key === feature);
  const name = f?.name || FALLBACK_NAMES[feature] || "This feature";
  const best = catalog ? cheapestPlanWith(feature, catalog, currency) : null;
  const canTrial = trial?.enabled && !trial?.used && !isStaff && isApproved;

  async function startTrial() {
    setBusy(true);
    setErr("");
    const { error } = await supabase.rpc("start_trial");
    setBusy(false);
    if (error) return setErr(error.message);
    track("trial_started", { from: `gate_${feature}` });
    billingChanged();
  }

  return (
    <div className={`fg-card${compact ? " fg-card-compact" : ""}`} role="region" aria-label={`${name} is locked`}>
      {onClose && (
        <button type="button" className="fg-close" onClick={onClose} aria-label="Close">
          <Icon name="x" size={16} />
        </button>
      )}
      <div className="fg-icon" aria-hidden="true">
        <Icon name={FEATURE_ICONS[feature] || "lock"} size={compact ? 20 : 26} />
        <span className="fg-lock"><Icon name="lock" size={12} /></span>
      </div>
      <h2 className="fg-title">{title || `${name} is part of a paid plan`}</h2>
      <p className="fg-text">{message || f?.description || "Upgrade your plan to use it."}</p>
      {best && (
        <p className="fg-price">
          Get it from <strong>{money(best.price, currency)}</strong> a month with <strong>{best.plan.name}</strong>
          {best.plan.kind === "single" ? " on its own" : ""}.
        </p>
      )}
      {err && <p className="fg-err">{err}</p>}
      <div className="fg-actions">
        <button type="button" className="adm-btn adm-btn-primary" onClick={() => navigate(`/pricing?feature=${feature}`)}>
          See plans
        </button>
        {canTrial && (
          <button type="button" className="adm-btn" onClick={startTrial} disabled={busy}>
            {busy ? "Starting…" : `Try ${trial.plan || "everything"} free for ${trial.days} days`}
          </button>
        )}
      </div>
      {!compact && (
        <p className="fg-foot">
          Already paid? <Link className="adm-link" to="/my-plan">Check your plan</Link>. Payments show up once an admin confirms them.
        </p>
      )}
    </div>
  );
}

/**
 * <FeatureGate feature="robot_lab" page> … </FeatureGate>
 * page: full-screen layout for routes outside the app shell.
 * taster: optional element shown instead of the upgrade card to someone
 *   without the feature: a limited free taste (e.g. <RobotLab taster />).
 *   Members who have the feature always get children, unchanged.
 */
export default function FeatureGate({ feature, page = false, taster = null, children }) {
  const { loading, has } = useEntitlements();
  const navigate = useNavigate();

  if (loading) {
    if (page) return <LogoLoader label="Checking your plan…" />;
    return (
      <div className="fg-inline">
        <div className="fg-spinner" aria-label="Checking your plan" />
      </div>
    );
  }
  if (has(feature)) return children;
  if (taster) return taster;

  if (!page) return <div className="fg-inline"><UpgradeCard feature={feature} /></div>;
  return (
    <div className="fg-page">
      <UpgradeCard feature={feature} />
      <button type="button" className="adm-btn adm-btn-ghost fg-back" onClick={() => navigate("/dashboard")}>
        <Icon name="arrowRight" size={14} style={{ transform: "rotate(180deg)" }} /> Back to home
      </button>
    </div>
  );
}
