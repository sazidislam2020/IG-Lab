// Frame for the public pricing pages: works signed in or out.
import { Link, useLocation } from "react-router-dom";
import { useAuth } from "../../contexts/AuthContext";
import { useTheme } from "../../contexts/ThemeContext";
import Icon from "../../components/Icon";
import "./Billing.css";
import LogoMark from "../../components/brand/LogoMark";

export default function PricingShell({ children }) {
  const { user, isAdmin, isTeacher } = useAuth();
  const { isDark, toggleTheme } = useTheme();
  const { pathname, search } = useLocation();
  const home = isAdmin ? "/admin" : isTeacher ? "/teacher" : "/dashboard";
  return (
    <div className="pr-page">
      <header className="pr-top">
        <Link to={user ? home : "/"} className="pr-brand">
          <LogoMark size={26} className="pr-brand-mark" />
          Ignite Lab
        </Link>
        <nav className="pr-top-nav" aria-label="Pricing">
          <Link to="/pricing" className="pr-top-link">Plans</Link>
          <Link to="/pricing/build" className="pr-top-link">Build your own</Link>
        </nav>
        <div className="pr-top-actions">
          <button type="button" className="adm-btn adm-btn-ghost adm-btn-icon" onClick={toggleTheme} aria-label={isDark ? "Use light theme" : "Use dark theme"}>
            <Icon name={isDark ? "sun" : "moon"} size={16} />
          </button>
          {user ? (
            <>
              <Link to="/my-plan" className="adm-btn adm-btn-ghost">My plan</Link>
              <Link to={home} className="adm-btn">Back to the app</Link>
            </>
          ) : (
            <>
              <Link to={`/login?next=${encodeURIComponent(pathname + search)}`} className="adm-btn adm-btn-ghost">Sign in</Link>
              <Link to="/signup" className="adm-btn adm-btn-primary">Sign up free</Link>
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
  const free = 12 - Number(yearlyMonths);
  return (
    <div className="pr-toggles">
      <div className="adm-segment" role="group" aria-label="Billing period">
        {[
          ["month", "Monthly"],
          ["year", free > 0 ? `Yearly, ${free} months free` : "Yearly"],
        ].map(([v, l]) => (
          <button key={v} type="button" className={`adm-segment-btn${interval === v ? " adm-segment-btn-active" : ""}`} aria-pressed={interval === v} onClick={() => setInterval(v)}>
            {l}
          </button>
        ))}
      </div>
      {usdEnabled && (
        <div className="adm-segment" role="group" aria-label="Currency">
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
