import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { useAuth } from "../../contexts/AuthContext";
import { useEntitlements, billingChanged } from "../../contexts/EntitlementsContext";
import { supabase } from "../../lib/supabase";
import {
  useCatalog, money, planPrice, planWorth, savedCurrency, saveCurrency, FEATURE_ICONS,
} from "../../lib/billing";
import Icon from "../../components/Icon";
import PricingShell, { BillingToggles } from "./PricingShell";
import LogoLoader from "../../components/brand/LogoLoader";

export function checkoutHref(user, query) {
  const target = `/checkout?${query}`;
  return user ? target : `/login?next=${encodeURIComponent(target)}`;
}

export default function Pricing() {
  const { user, isApproved } = useAuth();
  const ent = useEntitlements();
  const { loading, catalog, error } = useCatalog();
  const [params] = useSearchParams();
  const need = params.get("feature");
  const navigate = useNavigate();
  const [interval, setInterval] = useState(params.get("interval") === "year" ? "year" : "month");
  const [currency, setCurrencyState] = useState(savedCurrency());
  const [contact, setContact] = useState("");
  const [trialMsg, setTrialMsg] = useState("");

  const setCurrency = (c) => {
    setCurrencyState(c);
    saveCurrency(c);
  };

  useEffect(() => {
    supabase
      .from("site_settings")
      .select("setting_value")
      .eq("setting_key", "footer_contact_email")
      .maybeSingle()
      .then(({ data }) => setContact(data?.setting_value || ""));
  }, []);

  const cur = catalog && !catalog.settings.usd_enabled ? "BDT" : currency;
  const plans = useMemo(() => (catalog ? catalog.plans.filter((p) => p.is_active && p.is_public) : []), [catalog]);
  const bundles = plans.filter((p) => p.kind === "bundle");
  const singles = plans.filter((p) => p.kind === "single");
  const free = plans.find((p) => p.kind === "free");
  const school = plans.find((p) => p.kind === "school");
  const sellable = catalog ? catalog.features.filter((f) => f.is_active && f.key !== "data_reader") : [];
  const currentPlanId = ent.main?.plan_id;
  const needName = catalog?.features.find((f) => f.key === need)?.name;
  const per = interval === "year" ? "a year" : "a month";
  const canTrial = user && isApproved && ent.trial?.enabled && !ent.trial?.used && !ent.isStaff;

  async function startTrial() {
    setTrialMsg("");
    const { error: e } = await supabase.rpc("start_trial");
    if (e) return setTrialMsg(e.message);
    billingChanged();
    navigate("/my-plan?trial=1");
  }

  const buy = (p) => checkoutHref(user, `plan=${p.slug}&interval=${interval}&currency=${cur}`);

  return (
    <PricingShell>
      <section className="pr-hero">
        <h1 className="pr-title">Pay for what you use</h1>
        <p className="pr-sub">
          Start free. Pick one feature, a bundle, or build your own package. Cancel any time; your work and progress stay.
        </p>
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
            <Icon name="lock" size={14} /> <span>You need <strong>{needName}</strong>. Plans that include it are marked.</span>
          </p>
        )}
      </section>

      {loading && <LogoLoader variant="section" label="Loading plans…" />}
      {error && (
        <div className="adm-notice adm-notice-danger">Plans couldn't be loaded. Please try again in a moment.</div>
      )}

      {catalog && (
        <>
          <section className="pr-bundles" aria-label="Bundles">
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
                        <span className="pr-price-num">{money(price, cur)}</span>
                        <span className="pr-price-per">{per}</span>
                      </>
                    )}
                  </div>
                  <div className="pr-anchor">
                    {worth > (price || 0) && <span className="pr-worth">Worth {money(worth, cur)}</span>}
                    {yearSave > 0 && <span className="pr-save">Save {money(yearSave, cur)} a year</span>}
                  </div>
                  <ul className="pr-feats">
                    {sellable.map((f) => {
                      const on = p.features.includes(f.key);
                      return (
                        <li key={f.key} className={on ? "" : "pr-feat-off"}>
                          <Icon name={on ? "check" : "x"} size={14} />
                          <span>{f.name}</span>
                        </li>
                      );
                    })}
                  </ul>
                  <div className="pr-card-foot">
                    {isCurrent ? (
                      <Link to="/my-plan" className="adm-btn" style={{ width: "100%" }}>Your plan</Link>
                    ) : (
                      <Link to={buy(p)} className={`adm-btn${p.highlight ? " adm-btn-primary" : ""}`} style={{ width: "100%" }}>
                        Choose {p.name}
                      </Link>
                    )}
                  </div>
                </article>
              );
            })}
          </section>

          <section className="pr-row" aria-label="Free plan and trial">
            {free && (
              <div className="pr-free">
                <div>
                  <h2 className="pr-h2">Free</h2>
                  <p className="pr-muted">
                    Free course modules, the Learning Engine library, {free.limits?.code_runs_per_day ?? 3} code runs a day,
                    {" "}{free.limits?.projects ?? 1} project and {free.limits?.live_classes_per_month ?? 1} live class a month. No payment needed.
                  </p>
                </div>
                {!user && <Link to="/signup" className="adm-btn">Sign up free</Link>}
              </div>
            )}
            {catalog.settings.trial_enabled && (
              <div className="pr-free pr-trial">
                <div>
                  <h2 className="pr-h2">Try everything for {catalog.settings.trial_days} days</h2>
                  <p className="pr-muted">
                    One free trial of {catalog.plans.find((p) => p.id === catalog.settings.trial_plan_id)?.name || "every feature"} per account.
                    No payment details. When it ends you're back on Free.
                  </p>
                  {trialMsg && <p className="fg-err">{trialMsg}</p>}
                </div>
                {canTrial ? (
                  <button type="button" className="adm-btn adm-btn-primary" onClick={startTrial}>Start free trial</button>
                ) : !user ? (
                  <Link to="/signup" className="adm-btn adm-btn-primary">Sign up to try</Link>
                ) : ent.trial?.used ? (
                  <span className="pr-muted">Trial used</span>
                ) : null}
              </div>
            )}
          </section>

          {singles.length > 0 && (
            <section className="pr-section" aria-labelledby="pr-singles">
              <div className="pr-section-head">
                <h2 className="pr-h2" id="pr-singles">Just one thing</h2>
                <p className="pr-muted">One feature on its own. Two or more cost less in a bundle or your own package.</p>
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
                        {price === null ? "—" : money(price, cur)}
                        <span className="pr-price-per"> {interval === "year" ? "/yr" : "/mo"}</span>
                      </div>
                      {isCurrent ? (
                        <Link to="/my-plan" className="adm-btn adm-btn-ghost">Yours</Link>
                      ) : price !== null ? (
                        <Link to={buy(p)} className="adm-btn">Choose</Link>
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
                <h2 className="pr-h2">Build your own package</h2>
                <p className="pr-muted">
                  Pick the features you want. 2 features save {Number(catalog.settings.discount_2)}%, 3 save {Number(catalog.settings.discount_3)}%,
                  4 or more save {Number(catalog.settings.discount_4)}%.
                </p>
              </div>
              <Link to={`/pricing/build?interval=${interval}${need ? `&add=${need}` : ""}`} className="adm-btn adm-btn-primary">
                Build a package <Icon name="arrowRight" size={14} />
              </Link>
            </section>
          )}

          {school && (
            <section className="pr-school">
              <div>
                <h2 className="pr-h2">For schools and teams</h2>
                <p className="pr-muted">
                  {school.name}: every feature for each student, {money(planPrice(school, cur, "year") / 12, cur)} per student a month,
                  billed yearly. Teachers manage the seats with a join code.
                </p>
              </div>
              <div className="pr-school-actions">
                {contact && <a className="adm-btn" href={`mailto:${contact}?subject=School%20plan`}>Contact us</a>}
                {user && <Link className="adm-btn adm-btn-ghost" to="/my-plan#school">I have a school code</Link>}
              </div>
            </section>
          )}

          <section className="pr-faq" aria-labelledby="pr-faq">
            <h2 className="pr-h2" id="pr-faq">Questions</h2>
            <dl>
              <dt>How do I pay?</dt>
              <dd>
                By bKash or Nagad in taka{catalog.settings.usd_enabled ? ", or the method shown at checkout for US dollars" : ""}. You send the money,
                enter the transaction ID, and an admin confirms it, usually within a day. We email you at each step.
              </dd>
              <dt>Can I change plans later?</dt>
              <dd>
                Yes. Moving up starts right away and the unused days of your current plan count towards the price. Moving to a smaller plan
                starts when your current one ends.
              </dd>
              <dt>What happens when my plan ends?</dt>
              <dd>
                We remind you a week and a day before. You keep access for {catalog.settings.grace_days} more days, then move to Free. Nothing is
                deleted: your projects, progress and certificates stay.
              </dd>
              <dt>Is there a free trial?</dt>
              <dd>
                {catalog.settings.trial_enabled
                  ? `Yes, ${catalog.settings.trial_days} days of every feature, once per account, with no payment details.`
                  : "Not right now, but the Free plan never ends."}
              </dd>
            </dl>
          </section>
        </>
      )}
    </PricingShell>
  );
}
