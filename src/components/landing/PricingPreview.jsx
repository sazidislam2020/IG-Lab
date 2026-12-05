// Free plan and bundles from the billing catalog (same source as /pricing).
// The ribbon text comes from the plan's `highlight` field, so the home page
// shows exactly what /pricing shows (Pro "Most popular", All Access
// "Best value"), translated when it is one of the known labels.
import { Link } from "react-router-dom";
import { money } from "../../lib/billing";
import { useLang } from "../../i18n/LanguageContext";
import Icon from "../Icon";

const FEATURE_KEYS = ["courses", "code_lab", "data_lab", "robot_lab", "live_classes", "certificates"];
const RIBBONS = { "most popular": "landing.pr_most_popular", "best value": "landing.pr_best_value" };

export default function PricingPreview({ catalog, error }) {
  const { t, n, lang } = useLang();
  const taka = (v) => (lang === "bn" ? n(money(v, "BDT")) : money(v, "BDT"));

  if (error) {
    return (
      <p className="ln-pr-msg">
        {t("landing.pr_error")} <Link to="/pricing">{t("landing.pr_all")}</Link>
      </p>
    );
  }
  if (!catalog) {
    return (
      <div className="ln-pr-grid" aria-busy="true" aria-label={t("landing.pr_loading")}>
        {[0, 1, 2, 3].map((i) => <div key={i} className="ln-pr-card ln-pr-skel" />)}
      </div>
    );
  }

  const plans = catalog.plans.filter((p) => p.is_active && p.is_public && (p.kind === "free" || p.kind === "bundle"));
  const fname = (k) => (FEATURE_KEYS.includes(k) ? t(`landing.feat_${k}`) : catalog.features.find((f) => f.key === k)?.name || k);

  return (
    <div className="ln-pr-grid">
      {plans.map((p) => {
        const free = p.kind === "free";
        const ribbonKey = p.highlight ? RIBBONS[p.highlight.trim().toLowerCase()] : null;
        const ribbon = p.highlight ? (ribbonKey ? t(ribbonKey) : p.highlight) : null;
        const lines = free
          ? [t("landing.pr_free_1"), t("landing.pr_free_2"), t("landing.pr_free_3", { n: n(p.limits?.code_runs_per_day ?? 3) })]
          : p.features.filter((k) => k !== "data_reader").map(fname);
        return (
          <div key={p.id} className={`ln-pr-card${p.highlight ? " ln-pr-hl" : ""}`} style={{ "--plan": p.accent_color || "#A1A1AA" }}>
            {ribbon && <div className="ln-pr-ribbon">{ribbon}</div>}
            <h3 className="ln-pr-name">{p.name}</h3>
            <div className="ln-pr-price">
              <span className="ln-pr-amount">{free ? t("common.free") : taka(p.price_month_bdt)}</span>
              <span className="ln-pr-period">{free ? t("landing.pr_free_period") : t("landing.pr_month")}</span>
            </div>
            <ul className="ln-pr-list">
              {lines.map((l) => (
                <li key={l}>
                  <Icon name="check" size={16} strokeWidth={2.5} />
                  {l}
                </li>
              ))}
            </ul>
            <Link to={free ? "/signup" : "/pricing"} className={`ln-btn ${p.highlight ? "ln-btn-primary" : "ln-btn-ghost"} ln-btn-block`}>
              {free ? t("landing.pr_start_free") : t("landing.pr_see_plan")}
            </Link>
          </div>
        );
      })}
    </div>
  );
}
