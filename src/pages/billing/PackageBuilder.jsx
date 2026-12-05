import { useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useAuth } from "../../contexts/AuthContext";
import {
  useCatalog, money, featurePrice, customPrice, betterBundle, planPrice, savedCurrency, saveCurrency, FEATURE_ICONS,
} from "../../lib/billing";
import Icon from "../../components/Icon";
import PricingShell, { BillingToggles } from "./PricingShell";
import { checkoutHref, rich } from "./Pricing";
import { useLang } from "../../i18n/LanguageContext";
import LogoLoader from "../../components/brand/LogoLoader";

export default function PackageBuilder() {
  const { user } = useAuth();
  const { loading, catalog, error } = useCatalog();
  const { t, n } = useLang();
  const m = (amount, c) => n(money(amount, c));
  const [params] = useSearchParams();
  const [interval, setInterval] = useState(params.get("interval") === "year" ? "year" : "month");
  const [currency, setCurrencyState] = useState(savedCurrency());
  const [picked, setPicked] = useState(() => (params.get("add") ? [params.get("add")] : []));

  const setCurrency = (c) => {
    setCurrencyState(c);
    saveCurrency(c);
  };
  const cur = catalog && !catalog.settings.usd_enabled ? "BDT" : currency;
  const options = useMemo(
    () => (catalog ? catalog.features.filter((f) => f.is_active && f.custom_allowed && featurePrice(f, cur) !== null) : []),
    [catalog, cur],
  );
  const keys = picked.filter((k) => options.some((o) => o.key === k));
  const max = Number(catalog?.settings.custom_max_features || 5);
  const price = catalog ? customPrice(keys, catalog, cur, interval) : null;
  const better = catalog && price ? betterBundle(keys, price.total, catalog, cur, interval) : null;
  const allAccess = catalog?.plans.find((p) => p.slug === "all-access");
  const per = interval === "year" ? t("billing.per_year") : t("billing.per_month");

  function toggle(k) {
    setPicked((p) => (p.includes(k) ? p.filter((x) => x !== k) : p.length >= max ? p : [...p, k]));
  }

  if (catalog && !catalog.settings.custom_enabled) {
    return (
      <PricingShell>
        <div className="pr-hero">
          <h1 className="pr-title">{t("billing.build_title")}</h1>
          <p className="pr-sub">{t("billing.custom_off")}</p>
          <Link to="/pricing" className="adm-btn adm-btn-primary">{t("billing.see_plans")}</Link>
        </div>
      </PricingShell>
    );
  }

  const steps = catalog
    ? [
        [2, Number(catalog.settings.discount_2)],
        [3, Number(catalog.settings.discount_3)],
        [4, Number(catalog.settings.discount_4)],
      ]
    : [];

  return (
    <PricingShell>
      <section className="pr-hero pr-hero-tight">
        <h1 className="pr-title">{t("billing.build_title")}</h1>
        <p className="pr-sub">{t("billing.build_sub")}</p>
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
      </section>

      {loading && <LogoLoader variant="section" label={t("billing.loading_prices")} />}
      {error && <div className="adm-notice adm-notice-danger">{t("billing.features_error")}</div>}

      {catalog && (
        <div className="pb-grid">
          <section className="pb-options" aria-label={t("billing.features")}>
            {options.map((f) => {
              const on = keys.includes(f.key);
              const full = !on && keys.length >= max;
              return (
                <label key={f.key} className={`pb-option${on ? " pb-option-on" : ""}${full ? " pb-option-full" : ""}`}>
                  <input type="checkbox" checked={on} disabled={full} onChange={() => toggle(f.key)} />
                  <span className="pb-option-icon" aria-hidden="true"><Icon name={FEATURE_ICONS[f.key] || "star"} size={18} /></span>
                  <span className="pb-option-main">
                    <span className="pb-option-name">{f.name}</span>
                    <span className="pr-muted pb-option-desc">{f.description}</span>
                  </span>
                  <span className="pb-option-price">
                    {m(featurePrice(f, cur), cur)}
                    <span className="pr-price-per"> {t("billing.per_mo_short")}</span>
                  </span>
                  <span className="pb-check" aria-hidden="true">{on && <Icon name="check" size={14} />}</span>
                </label>
              );
            })}
            {keys.length >= max && <p className="pr-muted">{t("billing.max_features", { n: n(max) })}</p>}
          </section>

          <aside className="pb-summary" aria-live="polite">
            <h2 className="pr-h2">{t("billing.your_package")}</h2>
            <ol className="pb-ladder" aria-label={t("billing.discounts")}>
              {steps.map(([count, pct]) => (
                <li key={count} className={(count === 4 ? keys.length >= 4 : keys.length === count) ? "pb-ladder-on" : keys.length > count ? "pb-ladder-past" : ""}>
                  <span>{t("billing.n_features", { n: count === 4 ? `${n(4)}+` : n(count) })}</span>
                  <strong>{t("billing.pct_off", { n: n(pct) })}</strong>
                </li>
              ))}
            </ol>

            {keys.length === 0 ? (
              <p className="pr-muted">{t("billing.pick_one")}</p>
            ) : (
              <>
                <ul className="pb-lines">
                  {options.filter((o) => keys.includes(o.key)).map((o) => (
                    <li key={o.key}>
                      <span>{o.name}</span>
                      <span>{m(featurePrice(o, cur) * (interval === "year" ? Number(catalog.settings.yearly_months) : 1), cur)}</span>
                    </li>
                  ))}
                  {price.saving > 0 && (
                    <li className="pb-line-save">
                      <span>{t("billing.pkg_discount")}{price.pct ? ` (${n(price.pct)}%)` : ""}{interval === "year" ? t("billing.and_yearly") : ""}</span>
                      <span>−{m(price.saving, cur)}</span>
                    </li>
                  )}
                </ul>
                <div className="pb-total">
                  <span className="pr-price-num">{m(price.total, cur)}</span>
                  <span className="pr-price-per">{per}</span>
                </div>

                {better && (
                  <div className="pb-better">
                    <div className="pb-better-text">
                      {rich(t(better.plan.features.length > keys.length ? "billing.better_more" : "billing.better_same"), {
                        plan: <strong>{better.plan.name}</strong>,
                        price: <strong>{m(better.price, cur)}</strong>,
                      })}
                      {better.price < price.total ? t("billing.better_less", { x: m(price.total - better.price, cur) }) : ""}
                      {t("billing.full_stop")}
                      {better.plan.features.length > keys.length && (
                        <span className="pr-muted">
                          {" "}
                          {t("billing.better_adds", {
                            list: better.plan.features
                              .filter((k) => !keys.includes(k))
                              .map((k) => catalog.features.find((f) => f.key === k)?.name)
                              .filter(Boolean)
                              .join(", "),
                          })}
                        </span>
                      )}
                    </div>
                    <Link
                      to={checkoutHref(user, `plan=${better.plan.slug}&interval=${interval}&currency=${cur}`)}
                      className="adm-btn adm-btn-primary"
                    >
                      {t("billing.choose_x", { name: better.plan.name })}
                    </Link>
                  </div>
                )}

                <Link
                  to={checkoutHref(user, `features=${keys.join(",")}&interval=${interval}&currency=${cur}`)}
                  className={`adm-btn${better ? "" : " adm-btn-primary"} pb-continue`}
                >
                  {t("billing.continue_pkg")}
                </Link>
                {!user && <p className="pr-muted pb-note">{t("billing.signin_first")}</p>}
              </>
            )}
            <p className="pr-muted pb-note">
              {rich(t("billing.compare"), {
                link: <Link className="adm-link" to={`/pricing?interval=${interval}`}>{t("billing.compare_link")}</Link>,
                extra: allAccess ? t("billing.compare_all_access", { name: allAccess.name, price: m(planPrice(allAccess, cur, interval), cur), per }) : "",
              })}
            </p>
          </aside>
        </div>
      )}
    </PricingShell>
  );
}
