// Frame for the public pricing pages: works signed in or out.
import { Link, useLocation } from "react-router-dom";
import { useAuth } from "../../contexts/AuthContext";
import { useTheme } from "../../contexts/ThemeContext";
import { useLang } from "../../i18n/LanguageContext";
import LanguageSwitch from "../../i18n/LanguageSwitch";
import Icon from "../../components/Icon";
import "./Billing.css";
import LogoMark from "../../components/brand/LogoMark";

export default function PricingShell({ children }) {
  const { user, isAdmin, isTeacher } = useAuth();
  const { isDark, toggleTheme } = useTheme();
  const { t } = useLang();
  const { pathname, search } = useLocation();
  const home = isAdmin ? "/admin" : isTeacher ? "/teacher" : "/dashboard";
  return (
    <div className="pr-page">
      <header className="pr-top">
        <Link to={user ? home : "/"} className="pr-brand" aria-label="Ignite Lab">
          <LogoMark size={26} className="pr-brand-mark" />
          <span className="pr-brand-name">Ignite Lab</span>
        </Link>
        <nav className="pr-top-nav" aria-label={t("billing.nav_label")}>
          <Link to="/pricing" className="pr-top-link">{t("billing.nav_plans")}</Link>
          <Link to="/pricing/build" className="pr-top-link">{t("billing.nav_build")}</Link>
        </nav>
        <div className="pr-top-actions">
          <LanguageSwitch compact />
          <button
            type="button"
            className="adm-btn adm-btn-ghost adm-btn-icon"
            onClick={toggleTheme}
            aria-label={isDark ? t("billing.theme_light") : t("billing.theme_dark")}
          >
            <Icon name={isDark ? "sun" : "moon"} size={16} />
          </button>
          {user ? (
            <>
              <Link to="/my-plan" className="adm-btn adm-btn-ghost">{t("billing.my_plan")}</Link>
              <Link to={home} className="adm-btn">{t("billing.back_to_app")}</Link>
            </>
          ) : (
            <>
              <Link to={`/login?next=${encodeURIComponent(pathname + search)}`} className="adm-btn adm-btn-ghost">{t("common.sign_in")}</Link>
              <Link to="/signup" className="adm-btn adm-btn-primary">{t("billing.sign_up_free")}</Link>
            </>
          )}
        </div>
      </header>
      <main className="pr-main">{children}</main>
    </div>
  );
}

/** Monthly / yearly and BDT / USD switches. */
export function BillingToggles({ interval, setInterval, currency, setCurrency, usdEnabled, yearlyMonths = 10 }) {
  const { t, n } = useLang();
  const free = 12 - Number(yearlyMonths);
  return (
    <div className="pr-toggles">
      <div className="adm-segment" role="group" aria-label={t("billing.billing_period")}>
        {[
          ["month", t("billing.monthly")],
          ["year", free > 0 ? t("billing.yearly_free", { n: n(free) }) : t("billing.yearly")],
        ].map(([v, l]) => (
          <button key={v} type="button" className={`adm-segment-btn${interval === v ? " adm-segment-btn-active" : ""}`} aria-pressed={interval === v} onClick={() => setInterval(v)}>
            {l}
          </button>
        ))}
      </div>
      {usdEnabled && (
        <div className="adm-segment" role="group" aria-label={t("billing.currency")}>
          {[
            ["BDT", "৳ BDT"],
            ["USD", "$ USD"],
          ].map(([v, l]) => (
            <button key={v} type="button" className={`adm-segment-btn${currency === v ? " adm-segment-btn-active" : ""}`} aria-pressed={currency === v} onClick={() => setCurrency(v)}>
              {l}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
