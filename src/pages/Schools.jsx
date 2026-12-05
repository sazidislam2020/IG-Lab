// Public page for principals, ICT heads, teachers, robotics clubs and
// coaching centres: what the school gets, the free 30-day pilot, the price
// (school plan from the billing catalog), FAQ and the request form.
import { useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";
import { useLang } from "../i18n/LanguageContext";
import LanguageSwitch from "../i18n/LanguageSwitch";
import LogoMark from "../components/brand/LogoMark";
import ContactButtons from "../components/ContactButtons";
import SchoolRequestForm from "../components/SchoolRequestForm";
import { useCatalog, money, planPrice } from "../lib/billing";
import "../components/SchoolRequestForm.css";

const GETS = [1, 2, 3, 4, 5, 6];
const STEPS = [1, 2, 3, 4];
const FAQ = [1, 2, 3, 4];

export default function Schools() {
  const { user, isAdmin, isTeacher } = useAuth();
  const { t, n } = useLang();
  const { catalog } = useCatalog();
  const [formKind, setFormKind] = useState("pilot");

  const home = isAdmin ? "/admin" : isTeacher ? "/teacher" : "/dashboard";
  const plans = catalog?.plans?.filter((p) => p.kind === "school" && p.is_active) || [];
  const school = plans.find((p) => p.is_public) || plans[0];
  const year = planPrice(school, "BDT", "year");
  const month = year ? year / 12 : planPrice(school, "BDT", "month");

  const goToForm = (kind) => () => {
    setFormKind(kind);
    requestAnimationFrame(() => {
      const el = document.getElementById("request");
      if (!el) return;
      const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
      el.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
      el.querySelector("input[name='name']")?.focus({ preventScroll: true });
    });
  };

  return (
    <div className="sch-page">
      <header className="sch-top">
        <Link to={user ? home : "/"} className="sch-brand" aria-label={t("school.home")}>
          <LogoMark size={28} />
          <span className="sch-brand-text">Ignite Lab</span>
        </Link>
        <div className="sch-top-actions">
          <LanguageSwitch />
          {user ? (
            <Link to={home} className="sch-top-link">{t("school.open_app")}</Link>
          ) : (
            <Link to={`/login?next=${encodeURIComponent("/schools")}`} className="sch-top-link">{t("common.sign_in")}</Link>
          )}
        </div>
      </header>

      <main className="sch-main">
        <section className="sch-hero" aria-labelledby="sch-title">
          <p className="sch-eyebrow">{t("school.hero_eyebrow")}</p>
          <h1 className="sch-title" id="sch-title">{t("school.hero_title")}</h1>
          <p className="sch-sub">{t("school.hero_sub")}</p>
          <div className="sch-cta">
            <button type="button" className="srf-btn srf-btn-primary" onClick={goToForm("pilot")}>{t("school.hero_cta")}</button>
            <button type="button" className="srf-btn" onClick={goToForm("demo")}>{t("school.hero_cta_demo")}</button>
          </div>
        </section>

        <section className="sch-section" aria-labelledby="sch-who">
          <h2 className="sch-h2" id="sch-who">{t("school.who_title")}</h2>
          <ul className="sch-who">
            {[1, 2, 3, 4, 5].map((i) => <li key={i}>{t(`school.who_${i}`)}</li>)}
          </ul>
        </section>

        <section className="sch-section" aria-labelledby="sch-get">
          <h2 className="sch-h2" id="sch-get">{t("school.get_title")}</h2>
          <ul className="sch-cards">
            {GETS.map((i) => (
              <li key={i} className="sch-card">
                <h3>{t(`school.get_${i}_t`)}</h3>
                <p>{t(`school.get_${i}_b`)}</p>
              </li>
            ))}
          </ul>
        </section>

        <section className="sch-section" aria-labelledby="sch-pilot">
          <h2 className="sch-h2" id="sch-pilot">{t("school.pilot_title")}</h2>
          <ol className="sch-steps">
            {STEPS.map((i) => <li key={i}><span>{t(`school.step_${i}`)}</span></li>)}
          </ol>
          <p className="sch-note">{t("school.pilot_free")}</p>
        </section>

        <section className="sch-section" aria-labelledby="sch-price">
          <h2 className="sch-h2" id="sch-price">{t("school.price_title")}</h2>
          <div className="sch-price">
            {school && month ? (
              <>
                <p className="sch-price-name">{school.name}</p>
                <p className="sch-price-num">{t("school.price_per_student", { price: n(money(month, "BDT")) })}</p>
                {year ? <p className="sch-muted">{t("school.price_billed", { year: n(money(year, "BDT")) })}</p> : null}
                <p className="sch-muted">{t("school.price_includes")}</p>
              </>
            ) : (
              <p className="sch-muted">{t("school.price_ask")}</p>
            )}
            <p className="sch-muted">{t("school.price_club")}</p>
            <p className="sch-muted" style={{ fontWeight: 600, color: "var(--txt)" }}>{t("school.pilot_free")}</p>
            <p style={{ margin: 0 }}><Link className="sch-link" to="/pricing">{t("school.pricing_link")}</Link></p>
          </div>
        </section>

        <section className="sch-section" aria-labelledby="sch-faq">
          <h2 className="sch-h2" id="sch-faq">{t("school.faq_title")}</h2>
          <dl className="sch-faq">
            {FAQ.map((i) => (
              <div key={i}>
                <dt>{t(`school.faq_${i}_q`)}</dt>
                <dd>{t(`school.faq_${i}_a`)}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section className="sch-section" id="request" aria-labelledby="sch-form">
          <h2 className="sch-h2" id="sch-form">{t("school.form_section_title")}</h2>
          <div className="sch-form-wrap">
            <SchoolRequestForm key={formKind} initialKind={formKind} compact source="schools_page" />
            <aside className="sch-form-side">
              <p className="sch-muted">{t("school.form_section_sub")}</p>
              <ContactButtons topic="school" />
            </aside>
          </div>
        </section>

        <footer className="sch-foot">
          <span>{t("school.footer_note")}</span>
          <Link to="/pricing">{t("school.pricing_link")}</Link>
          <Link to="/privacy">{t("school.privacy")}</Link>
        </footer>
      </main>
    </div>
  );
}
