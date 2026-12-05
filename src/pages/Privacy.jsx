// Public privacy page: a plain summary of what Ignite Lab keeps and why.
import { Link } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";
import { useLang } from "../i18n/LanguageContext";
import LanguageSwitch from "../i18n/LanguageSwitch";
import LogoMark from "../components/brand/LogoMark";
import ContactButtons from "../components/ContactButtons";
import "./billing/Billing.css";

const SECTIONS = [
  { h: "pv_store_h", items: ["pv_store_account", "pv_store_progress", "pv_store_payments", "pv_store_parents", "pv_store_events", "pv_store_tags"] },
  { h: "pv_why_h", items: ["pv_why_1", "pv_why_2", "pv_why_3", "pv_why_4"] },
  { h: "pv_who_h", items: ["pv_who_admins", "pv_who_teachers", "pv_who_parents", "pv_who_services", "pv_who_never"] },
  { h: "pv_cookies_h", text: "pv_cookies_text" },
  { h: "pv_children_h", text: "pv_children_text" },
  { h: "pv_keep_h", text: "pv_keep_text" },
];

export default function Privacy() {
  const { user } = useAuth();
  const { t } = useLang();
  return (
    <div className="pr-page">
      <header className="pr-top">
        <Link to={user ? "/dashboard" : "/"} className="pr-brand" aria-label="Ignite Lab">
          <LogoMark size={26} className="pr-brand-mark" />
          <span className="pr-brand-name">Ignite Lab</span>
        </Link>
        <div className="pr-top-actions">
          <LanguageSwitch compact />
          <Link to={user ? "/dashboard" : "/"} className="adm-btn adm-btn-ghost">{t("growth.pv_back")}</Link>
        </div>
      </header>
      <main className="pr-main pv-main">
        <p className="adm-notice adm-notice-warn pv-draft" role="note">
          <strong>{t("growth.pv_draft")}</strong>
        </p>
        <h1 className="pr-title">{t("growth.pv_title")}</h1>
        <p className="pr-sub pv-lede">{t("growth.pv_lede")}</p>

        {SECTIONS.map((s) => (
          <section key={s.h} className="pv-section" aria-labelledby={s.h}>
            <h2 className="pr-h2" id={s.h}>{t(`growth.${s.h}`)}</h2>
            {s.items ? (
              <ul className="pv-list">
                {s.items.map((k) => <li key={k}>{t(`growth.${k}`)}</li>)}
              </ul>
            ) : (
              <p className="pv-text">{t(`growth.${s.text}`)}</p>
            )}
          </section>
        ))}

        <section className="pv-section" aria-labelledby="pv-delete">
          <h2 className="pr-h2" id="pv-delete">{t("growth.pv_delete_h")}</h2>
          <p className="pv-text">{t("growth.pv_delete_text")}</p>
          <ContactButtons topic="general" />
        </section>

        <p className="pr-muted pv-updated">{t("growth.pv_updated")}</p>
      </main>
    </div>
  );
}
