import { useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useAuth } from "../../contexts/AuthContext";
import {
  useCatalog, money, featurePrice, customPrice, betterBundle, planPrice, savedCurrency, saveCurrency, FEATURE_ICONS,
} from "../../lib/billing";
import Icon from "../../components/Icon";
import PricingShell, { BillingToggles } from "./PricingShell";
import { checkoutHref } from "./Pricing";
import LogoLoader from "../../components/brand/LogoLoader";

export default function PackageBuilder() {
  const { user } = useAuth();
  const { loading, catalog, error } = useCatalog();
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
  const per = interval === "year" ? "a year" : "a month";

  function toggle(k) {
    setPicked((p) => (p.includes(k) ? p.filter((x) => x !== k) : p.length >= max ? p : [...p, k]));
  }

  if (catalog && !catalog.settings.custom_enabled) {
    return (
      <PricingShell>
        <div className="pr-hero">
          <h1 className="pr-title">Build your own package</h1>
          <p className="pr-sub">Custom packages aren't available right now. Have a look at the ready-made plans.</p>
          <Link to="/pricing" className="adm-btn adm-btn-primary">See plans</Link>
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
        <h1 className="pr-title">Build your own package</h1>
        <p className="pr-sub">Tick what you want. The more you add, the bigger the discount.</p>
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

      {loading && <LogoLoader variant="section" label="Loading prices…" />}
      {error && <div className="adm-notice adm-notice-danger">Features couldn't be loaded. Please try again in a moment.</div>}

      {catalog && (
        <div className="pb-grid">
          <section className="pb-options" aria-label="Features">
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
                    {money(featurePrice(f, cur), cur)}
                    <span className="pr-price-per"> /mo</span>
                  </span>
                  <span className="pb-check" aria-hidden="true">{on && <Icon name="check" size={14} />}</span>
                </label>
              );
            })}
            {keys.length >= max && <p className="pr-muted">A custom package can have up to {max} features.</p>}
          </section>

          <aside className="pb-summary" aria-live="polite">
            <h2 className="pr-h2">Your package</h2>
            <ol className="pb-ladder" aria-label="Discounts">
              {steps.map(([n, pct]) => (
                <li key={n} className={(n === 4 ? keys.length >= 4 : keys.length === n) ? "pb-ladder-on" : keys.length > n ? "pb-ladder-past" : ""}>
                  <span>{n === 4 ? "4+" : n} features</span>
                  <strong>{pct}% off</strong>
                </li>
              ))}
            </ol>

            {keys.length === 0 ? (
              <p className="pr-muted">Pick at least one feature to see the price.</p>
            ) : (
              <>
                <ul className="pb-lines">
                  {options.filter((o) => keys.includes(o.key)).map((o) => (
                    <li key={o.key}>
                      <span>{o.name}</span>
                      <span>{money(featurePrice(o, cur) * (interval === "year" ? Number(catalog.settings.yearly_months) : 1), cur)}</span>
                    </li>
                  ))}
                  {price.saving > 0 && (
                    <li className="pb-line-save">
                      <span>Package discount{price.pct ? ` (${price.pct}%)` : ""}{interval === "year" ? " and yearly saving" : ""}</span>
                      <span>−{money(price.saving, cur)}</span>
                    </li>
                  )}
                </ul>
                <div className="pb-total">
                  <span className="pr-price-num">{money(price.total, cur)}</span>
                  <span className="pr-price-per">{per}</span>
                </div>

                {better && (
                  <div className="pb-better">
                    <div className="pb-better-text">
                      <strong>{better.plan.name}</strong> has {better.plan.features.length > keys.length ? "all of this and more" : "the same"} for{" "}
                      <strong>{money(better.price, cur)}</strong>
                      {better.price < price.total ? `, ${money(price.total - better.price, cur)} less` : ""}.
                      {better.plan.features.length > keys.length && (
                        <span className="pr-muted">
                          {" "}Adds{" "}
                          {better.plan.features
                            .filter((k) => !keys.includes(k))
                            .map((k) => catalog.features.find((f) => f.key === k)?.name)
                            .filter(Boolean)
                            .join(", ")}
                          .
                        </span>
                      )}
                    </div>
                    <Link
                      to={checkoutHref(user, `plan=${better.plan.slug}&interval=${interval}&currency=${cur}`)}
                      className="adm-btn adm-btn-primary"
                    >
                      Choose {better.plan.name}
                    </Link>
                  </div>
                )}

                <Link
                  to={checkoutHref(user, `features=${keys.join(",")}&interval=${interval}&currency=${cur}`)}
                  className={`adm-btn${better ? "" : " adm-btn-primary"} pb-continue`}
                >
                  Continue with my package
                </Link>
                {!user && <p className="pr-muted pb-note">You'll sign in or sign up first.</p>}
              </>
            )}
            <p className="pr-muted pb-note">
              Compare with <Link className="adm-link" to={`/pricing?interval=${interval}`}>ready-made plans</Link>
              {catalog.plans.find((p) => p.slug === "all-access") &&
                `: All Access is ${money(planPrice(catalog.plans.find((p) => p.slug === "all-access"), cur, interval), cur)} ${per}`}
              .
            </p>
          </aside>
        </div>
      )}
    </PricingShell>
  );
}
