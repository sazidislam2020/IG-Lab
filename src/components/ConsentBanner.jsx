// Asks once for analytics cookies (Meta Pixel / Google Analytics). Shown
// only when one of those tags is set up in Site settings and the visitor
// hasn't answered yet. Our own anonymous events don't depend on it.
import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";
import { useLang } from "../i18n/LanguageContext";
import { getConsent, setConsent, tagsConfigured } from "../lib/analytics";

const CSS = `
.cb-bar {
  position: fixed; left: 12px; right: 12px; bottom: 12px; z-index: 900;
  max-width: 720px; margin: 0 auto;
  display: flex; align-items: center; gap: 10px 16px; flex-wrap: wrap;
  padding: 12px 14px;
  background: var(--card, #fff); color: var(--txt, #18181b);
  border: 1px solid var(--border, #e7e8ec); border-radius: 12px;
  box-shadow: 0 8px 28px rgba(0, 0, 0, 0.18);
  font: 14px/1.5 'Inter', 'Hind Siliguri', system-ui, sans-serif;
}
.cb-text { flex: 1 1 260px; margin: 0; }
.cb-text a { color: var(--accent-link, #c2410c); text-decoration: underline; }
.cb-actions { display: flex; gap: 8px; flex: 0 0 auto; }
.cb-btn {
  min-height: 44px; padding: 0 16px; border-radius: 8px; cursor: pointer;
  font: inherit; font-weight: 600; border: 1px solid var(--border, #d8dae0);
  background: transparent; color: inherit;
}
.cb-btn-yes { background: var(--accent, #ff6b2b); border-color: var(--accent, #ff6b2b); color: #18181b; }
.cb-btn:focus-visible, .cb-text a:focus-visible { outline: 2px solid var(--accent, #ff6b2b); outline-offset: 2px; }
@media (max-width: 768px) {
  .cb-bar.cb-above-nav { bottom: calc(72px + env(safe-area-inset-bottom, 0px)); }
}
@media (max-width: 420px) {
  .cb-actions { width: 100%; }
  .cb-btn { flex: 1; }
}
@media (prefers-reduced-motion: no-preference) {
  .cb-bar { animation: cb-in 0.25s ease-out; }
  @keyframes cb-in { from { opacity: 0; transform: translateY(8px); } to { opacity: 1; transform: none; } }
}
`;

// Pages where the phone bottom navigation is never shown (see BottomNav).
const NO_NAV = ["/", "/login", "/signup", "/reset-password", "/simulation", "/pricing", "/pricing/build", "/try", "/schools", "/privacy"];

export default function ConsentBanner() {
  const { pathname } = useLocation();
  const { user } = useAuth();
  const { t } = useLang();
  const [show, setShow] = useState(false);

  useEffect(() => {
    if (getConsent() !== null) return;
    let live = true;
    tagsConfigured().then((yes) => live && yes && getConsent() === null && setShow(true));
    return () => { live = false; };
  }, []);

  if (!show) return null;
  if (pathname === "/admin" || pathname.startsWith("/admin/")) return null;

  const answer = (yes) => {
    setConsent(yes);
    setShow(false);
  };
  const aboveNav = Boolean(user) && !NO_NAV.includes(pathname);

  return (
    <div className={`cb-bar${aboveNav ? " cb-above-nav" : ""}`} role="region" aria-label={t("growth.consent_label")}>
      <style>{CSS}</style>
      <p className="cb-text">
        {t("growth.consent_text")} <Link to="/privacy">{t("growth.consent_more")}</Link>
      </p>
      <div className="cb-actions">
        <button type="button" className="cb-btn" onClick={() => answer(false)}>{t("growth.consent_no")}</button>
        <button type="button" className="cb-btn cb-btn-yes" onClick={() => answer(true)}>{t("growth.consent_yes")}</button>
      </div>
    </div>
  );
}
