import { Fragment, useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { useAuth } from "../../contexts/AuthContext";
import { useEntitlements, billingChanged } from "../../contexts/EntitlementsContext";
import { supabase } from "../../lib/supabase";
import {
  useCatalog, money, planPrice, planWorth, savedCurrency, saveCurrency, FEATURE_ICONS,
} from "../../lib/billing";
import { useLang } from "../../i18n/LanguageContext";
import { track } from "../../lib/analytics";
import Icon from "../../components/Icon";
import ContactButtons from "../../components/ContactButtons";
import PricingShell, { BillingToggles } from "./PricingShell";
import LogoLoader from "../../components/brand/LogoLoader";

export function checkoutHref(user, query) {
  const target = `/checkout?${query}`;
  return user ? target : `/login?next=${encodeURIComponent(target)}`;
}

/** Fills {name} placeholders in a translated string with React nodes. */
export function rich(text, parts) {
  return text.split(/(\{\w+\})/).map((s, i) => {
    const m = s.match(/^\{(\w+)\}$/);
    return m && parts[m[1]] !== undefined ? <Fragment key={i}>{parts[m[1]]}</Fragment> : s;
  });
}

export default function Pricing() {
  const { user, isApproved } = useAuth();
  const ent = useEntitlements();
  const { loading, catalog, error } = useCatalog();
  const { t, n } = useLang();
  const [params] = useSearchParams();
  const need = params.get("feature");
  const navigate = useNavigate();
  const [interval, setInterval] = useState(params.get("interval") === "year" ? "year" : "month");
  const [currency, setCurrencyState] = useState(savedCurrency());
  const [trialMsg, setTrialMsg] = useState("");
  const [trialBusy, setTrialBusy] = useState(false);

  const setCurrency = (c) => {
    setCurrencyState(c);
    saveCurrency(c);
  };

  useEffect(() => {
    track("pricing_view");
  }, []);

  const m = (amount, c) => n(money(amount, c));
  const cur = catalog && !catalog.settings.usd_enabled ? "BDT" : currency;
  const plans = useMemo(() => (catalog ? catalog.plans.filter((p) => p.is_active && p.is_public) : []), [catalog]);
  const bundles = plans.filter((p) => p.kind === "bundle");
  const singles = plans.filter((p) => p.kind === "single");
  const free = plans.find((p) => p.kind === "free");
  const school = plans.find((p) => p.kind === "school");
  const sellable = catalog ? catalog.features.filter((f) => f.is_active && f.key !== "data_reader") : [];
  const currentPlanId = ent.main?.plan_id;
  const needName = catalog?.features.find((f) => f.key === need)?.name;
  const per = interval === "year" ? t("billing.per_year") : t("billing.per_month");
  const canTrial = user && isApproved && ent.trial?.enabled && !ent.trial?.used && !ent.isStaff;
  const trialPlan = catalog ? catalog.plans.find((p) => p.id === catalog.settings.trial_plan_id)?.name || t("billing.every_feature") : "";
  const showTrial = catalog?.settings.trial_enabled && (!user || canTrial);

  async function startTrial() {
    if (trialBusy) return;
    setTrialMsg("");
    setTrialBusy(true);
    const { error: e } = await supabase.rpc("start_trial");
    setTrialBusy(false);
    if (e) return setTrialMsg(e.message);
    track("trial_started", { plan: trialPlan, from: "pricing" });
    billingChanged();
    navigate("/my-plan?trial=1");
  }

  const buy = (p) => checkoutHref(user, `plan=${p.slug}&interval=${interval}&currency=${cur}`);

  return (
    <PricingShell>
      <section className="pr-hero">
        <h1 className="pr-title">{t("billing.pricing_title")}</h1>
        {showTrial && (
          <div className="pr-trial-bar" role="region" aria-label={t("billing.trial_region")}>
            <div className="pr-trial-bar-text">
              <strong>{t("billing.trial_banner", { days: n(catalog.settings.trial_days) })}</strong>
              <span className="pr-muted">{t("billing.trial_banner_sub", { plan: trialPlan })}</span>
              {trialMsg && <span className="fg-err">{trialMsg}</span>}
            </div>
            {canTrial ? (
              <button type="button" className="adm-btn adm-btn-primary" onClick={startTrial} disabled={trialBusy}>
                {trialBusy ? t("billing.starting") : t("billing.start_trial")}
              </button>
            ) : (
              <Link to="/signup" className="adm-btn adm-btn-primary">{t("billing.signup_to_try")}</Link>
            )}
          </div>
        )}
        <p className="pr-sub">{t("billing.pricing_sub")}</p>
        {catalog && (
          <BillingToggles
            interval={interval}
            setInterval={setInterval}
            currency={cur}
            setCurrency={setCurrency}
            usdEnabled={catalog.settings.usd_enabled}
            yearlyMonths={catalog.settings.yearly_months}
          />
        )}
        {need && needName && (
          <p className="adm-notice adm-notice-warn pr-need">
            <Icon name="lock" size={14} /> <span>{rich(t("billing.need_feature"), { name: <strong>{needName}</strong> })}</span>
          </p>
        )}
      </section>

      {loading && <LogoLoader variant="section" label={t("billing.loading_plans")} />}
      {error && <div className="adm-notice adm-notice-danger">{t("billing.plans_error")}</div>}

      {catalog && (
        <>
          <section className="pr-bundles" aria-label={t("billing.bundles")}>
            {bundles.map((p) => {
              const price = planPrice(p, cur, interval);
              const worth = planWorth(p, catalog, cur, interval);
              const monthly = planPrice(p, cur, "month");
              const yearSave = interval === "year" && monthly ? monthly * 12 - price : 0;
              const has = need && p.features.includes(need);
              const isCurrent = currentPlanId === p.id;
              return (
                <article
                  key={p.id}
                  className={`pr-card${p.highlight ? " pr-card-hl" : ""}${has ? " pr-card-need" : ""}`}
                  style={{ "--plan": p.accent_color }}
                >
                  {p.highlight && <div className="pr-ribbon">{p.highlight}</div>}
                  <h2 className="pr-card-name">{p.name}</h2>
                  <p className="pr-card-tag">{p.tagline}</p>
                  <div className="pr-price">
                    {price === null ? (
                      <span className="pr-price-num">—</span>
                    ) : (
                      <>
                        <span className="pr-price-num">{m(price, cur)}</span>
                        <span className="pr-price-per">{per}</span>
                      </>
                    )}
                  </div>
                  <div className="pr-anchor">
                    {worth > (price || 0) && <span className="pr-worth">{t("billing.worth", { x: m(worth, cur) })}</span>}
                    {yearSave > 0 && <span className="pr-save">{t("billing.save_year", { x: m(yearSave, cur) })}</span>}
                  </div>
                  <ul className="pr-feats">
                    {sellable.map((f) => {
                      const on = p.features.includes(f.key);
                      return (
                        <li key={f.key} className={on ? "" : "pr-feat-off"}>
                          <Icon name={on ? "check" : "x"} size={14} />
                          <span>{f.name}</span>
                          {!on && <span className="sr-only"> ({t("billing.not_included")})</span>}
                        </li>
                      );
                    })}
                  </ul>
                  <div className="pr-card-foot">
                    {isCurrent ? (
                      <Link to="/my-plan" className="adm-btn" style={{ width: "100%" }}>{t("billing.your_plan")}</Link>
                    ) : (
                      <Link to={buy(p)} className={`adm-btn${p.highlight ? " adm-btn-primary" : ""}`} style={{ width: "100%" }}>
                        {t("billing.choose_x", { name: p.name })}
                      </Link>
                    )}
                  </div>
                </article>
              );
            })}
          </section>

          {free && (
            <section className="pr-row" aria-label={t("billing.free_plan")}>
              <div className="pr-free">
                <div>
                  <h2 className="pr-h2">{t("billing.free")}</h2>
                  <p className="pr-muted">
                    {t("billing.free_desc", {
                      runs: n(free.limits?.code_runs_per_day ?? 3),
                      projects: n(free.limits?.projects ?? 1),
                      classes: n(free.limits?.live_classes_per_month ?? 1),
                    })}
                  </p>
                </div>
                {!user && <Link to="/signup" className="adm-btn">{t("billing.sign_up_free")}</Link>}
              </div>
            </section>
          )}

          {singles.length > 0 && (
            <section className="pr-section" aria-labelledby="pr-singles">
              <div className="pr-section-head">
                <h2 className="pr-h2" id="pr-singles">{t("billing.just_one")}</h2>
                <p className="pr-muted">{t("billing.just_one_sub")}</p>
              </div>
              <div className="pr-singles">
                {singles.map((p) => {
                  const price = planPrice(p, cur, interval);
                  const k = p.features[0];
                  const isCurrent = currentPlanId === p.id;
                  return (
                    <article key={p.id} className={`pr-single${need && p.features.includes(need) ? " pr-card-need" : ""}`}>
                      <span className="pr-single-icon" style={{ color: p.accent_color }} aria-hidden="true">
                        <Icon name={FEATURE_ICONS[k] || "star"} size={18} />
                      </span>
                      <div className="pr-single-main">
                        <div className="pr-single-name">{p.name}</div>
                        <div className="pr-muted pr-single-tag">{p.tagline}</div>
                      </div>
                      <div className="pr-single-price">
                        {price === null ? "—" : m(price, cur)}
                        <span className="pr-price-per"> {interval === "year" ? t("billing.per_yr_short") : t("billing.per_mo_short")}</span>
                      </div>
                      {isCurrent ? (
                        <Link to="/my-plan" className="adm-btn adm-btn-ghost">{t("billing.yours")}</Link>
                      ) : price !== null ? (
                        <Link to={buy(p)} className="adm-btn" aria-label={t("billing.choose_x", { name: p.name })}>{t("billing.choose")}</Link>
                      ) : null}
                    </article>
                  );
                })}
              </div>
            </section>
          )}

          {catalog.settings.custom_enabled && (
            <section className="pr-build">
              <div>
                <h2 className="pr-h2">{t("billing.build_title")}</h2>
                <p className="pr-muted">
                  {t("billing.build_pricing_sub", {
                    d2: n(Number(catalog.settings.discount_2)),
                    d3: n(Number(catalog.settings.discount_3)),
                    d4: n(Number(catalog.settings.discount_4)),
                  })}
                </p>
              </div>
              <Link to={`/pricing/build?interval=${interval}${need ? `&add=${need}` : ""}`} className="adm-btn adm-btn-primary">
                {t("billing.build_cta")} <Icon name="arrowRight" size={14} />
              </Link>
            </section>
          )}

          <section className="pr-school" aria-labelledby="pr-school-h">
            <div>
              <h2 className="pr-h2" id="pr-school-h">{t("billing.school_title")}</h2>
              <p className="pr-muted">
                {school
                  ? t("billing.school_desc", { plan: school.name, price: m(planPrice(school, cur, "year") / 12, cur) })
                  : t("billing.school_desc_plain")}
              </p>
              <ContactButtons topic="school" className="pr-school-contact" />
            </div>
            <div className="pr-school-actions">
              <Link className="adm-btn adm-btn-primary" to="/schools">{t("billing.school_pilot")}</Link>
              {user && <Link className="adm-btn adm-btn-ghost" to="/my-plan#school">{t("billing.have_school_code")}</Link>}
            </div>
          </section>

          <section className="pr-faq" aria-labelledby="pr-faq">
            <h2 className="pr-h2" id="pr-faq">{t("billing.faq")}</h2>
            <dl>
              <dt>{t("billing.faq_pay_q")}</dt>
              <dd>{t("billing.faq_pay_a", { usd: catalog.settings.usd_enabled ? t("billing.faq_pay_usd") : "" })}</dd>
              <dt>{t("billing.faq_change_q")}</dt>
              <dd>{t("billing.faq_change_a")}</dd>
              <dt>{t("billing.faq_end_q")}</dt>
              <dd>{t("billing.faq_end_a", { days: n(catalog.settings.grace_days) })}</dd>
              <dt>{t("billing.faq_trial_q")}</dt>
              <dd>
                {catalog.settings.trial_enabled
                  ? t("billing.faq_trial_yes", { days: n(catalog.settings.trial_days) })
                  : t("billing.faq_trial_no")}
              </dd>
            </dl>
          </section>
        </>
      )}
    </PricingShell>
  );
}
