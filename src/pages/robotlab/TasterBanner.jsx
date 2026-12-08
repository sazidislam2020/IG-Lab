// The Robot Lab "free taste" for members without the robot_lab feature:
// a slim banner over the lab, and a small lock for the parts that need a plan.
import { useState } from "react";
import { Link } from "react-router-dom";
import { useEntitlements, billingChanged } from "../../contexts/EntitlementsContext";
import { useAuth } from "../../contexts/AuthContext";
import { supabase } from "../../lib/supabase";
import { useLang } from "../../i18n/LanguageContext";
import { track } from "../../lib/analytics";
import Icon from "../../components/Icon";

const UNLOCK_URL = "/pricing?feature=robot_lab";

// text: the i18n key of the banner line (the drone lab has its own).
export function TasterBanner({ text = "try.taster_banner" }) {
  const { t, n } = useLang();
  const { trial, isStaff } = useEntitlements();
  const { isApproved } = useAuth();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const canTrial = trial?.enabled && !trial?.used && !isStaff && isApproved;

  async function startTrial() {
    setBusy(true);
    setErr("");
    const { error } = await supabase.rpc("start_trial");
    setBusy(false);
    if (error) return setErr(error.message);
    track("trial_started", { from: "robot_taster" });
    billingChanged(); // the gate re-checks and opens the full lab
  }

  return (
    <div className="rl-taster" role="region" aria-label={t("try.taster_label")}>
      <span className="rl-taster-text">
        <Icon name="lock" size={14} /> {t(text)}
      </span>
      <span className="rl-taster-actions">
        {canTrial && (
          <button type="button" className="rl-btn rl-btn-primary rl-btn-small" onClick={startTrial} disabled={busy}>
            {busy ? t("try.taster_starting") : t("try.taster_trial", { days: n(trial.days || 7) })}
          </button>
        )}
        <Link to={UNLOCK_URL} className={`rl-btn rl-btn-small${canTrial ? "" : " rl-btn-primary"}`}>{t("try.taster_plans")}</Link>
      </span>
      {err && <span className="rl-taster-err" role="alert">{err}</span>}
    </div>
  );
}

/** A small lock in place of a part the taste doesn't include. */
export function TasterLock({ what }) {
  const { t } = useLang();
  return (
    <div className="rl-lock">
      <span className="rl-lock-icon" aria-hidden="true"><Icon name="lock" size={16} /></span>
      <div>
        <b>{t(`try.taster_lock_${what}`)}</b>
        <p>{t("try.taster_lock_text")}</p>
        <Link to={UNLOCK_URL} className="rl-btn rl-btn-primary rl-btn-small">{t("try.taster_unlock")}</Link>
      </div>
    </div>
  );
}
