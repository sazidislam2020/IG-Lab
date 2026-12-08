// Public home page. Speaks to every ICP audience (parents, schools,
// university students and job seekers, teachers and clubs; docs/ICP.md),
// shows every product feature, and uses a live 3D robot arm as the hero
// picture. All text is in src/i18n/strings/landing.js (English and Bangla).
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useTheme } from "../contexts/ThemeContext";
import { useLang } from "../i18n/LanguageContext";
import { loadCatalog, money } from "../lib/billing";
import { track } from "../lib/analytics";
import ContactButtons from "../components/ContactButtons";
import Icon from "../components/Icon";
import LandingHeader, { Brand } from "../components/landing/LandingHeader";
import HeroStage from "../components/landing/HeroStage";
import PricingPreview from "../components/landing/PricingPreview";
import IndustrialTrack from "../components/landing/IndustrialTrack";
import { CourseCard } from "../components/course/CourseBits";
import { loadPublicCourses } from "../lib/coursePages";
import "../components/landing/landing.css";

const PILOT_DAYS = 30;

/** Prices used in the audience text, from the catalog (fallbacks = launch prices). */
function pricesFrom(catalog) {
  const plan = (slug) => catalog?.plans.find((p) => p.slug === slug && p.is_active);
  const num = (v, d) => (v === null || v === undefined || v === "" ? d : Number(v));
  const all = num(plan("all-access")?.price_month_bdt, 899);
  const schoolYear = num(plan("school")?.price_year_bdt, 4788);
  return {
    trialDays: num(catalog?.settings?.trial_days, 7),
    allMonth: all,
    allYear: num(plan("all-access")?.price_year_bdt, 8990),
    allDay: Math.round(all / 30),
    dataMonth: num(plan("data-pass")?.price_month_bdt, 299),
    seat: Math.round(schoolYear / 12),
  };
}

// A small robot-arm glyph for the Robot Lab card (Icon has none).
function ArmGlyph() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M4 21h9" />
      <path d="M6.5 21v-3h4v3" />
      <path d="M8.5 18 7 11l8-4" />
      <circle cx="7" cy="11" r="1.6" />
      <circle cx="15" cy="7" r="1.6" />
      <path d="m16.5 8 3 2.5M19.5 10.5l-1.5 2M19.5 10.5l2 1" />
    </svg>
  );
}

const FEATURES = [
  { key: "courses", icon: "book", color: "#FF6B2B" },
  { key: "code", icon: "code", color: "#22D3EE" },
  { key: "data", icon: "chart", color: "#A78BFA" },
  { key: "robot", icon: null, color: "#34D399" },
  { key: "live", icon: "video", color: "#F472B6" },
  { key: "cert", icon: "award", color: "#FACC15" },
  { key: "points", icon: "bolt", color: "#FB923C" },
  { key: "teacher", icon: "users", color: "#60A5FA" },
];

function Bullets({ items }) {
  return (
    <ul className="ln-bullets">
      {items.map((s) => (
        <li key={s}>
          <span className="ln-tick" aria-hidden="true"><Icon name="check" size={14} strokeWidth={3} /></span>
          {s}
        </li>
      ))}
    </ul>
  );
}

function SectionHead({ id, kicker, title, sub }) {
  return (
    <div className="ln-head">
      <p className="ln-kicker">{kicker}</p>
      <h2 id={id} className="ln-h2">{title}</h2>
      {sub && <p className="ln-sub">{sub}</p>}
    </div>
  );
}

export default function Landing() {
  const { isDark } = useTheme();
  const { t, n } = useLang();
  const [courses, setCourses] = useState([]);
  useEffect(() => {
    let live = true;
    loadPublicCourses().then(({ courses: list }) => live && setCourses(list));
    return () => { live = false; };
  }, []);
  const [catalog, setCatalog] = useState(null);
  const [catalogError, setCatalogError] = useState(false);

  useEffect(() => {
    track("landing_view");
    let live = true;
    loadCatalog()
      .then((c) => {
        if (!live) return;
        if (c.error) setCatalogError(true);
        else setCatalog(c);
      })
      .catch(() => live && setCatalogError(true));
    return () => {
      live = false;
    };
  }, []);

  const P = pricesFrom(catalog);
  const days = n(P.trialDays);
  const tk = (v) => n(money(v, "BDT").replace("৳", ""));
  const year = new Date().getFullYear();

  return (
    <div className="ln">
      <a className="ln-skip" href="#main">{t("landing.skip")}</a>
      <LandingHeader />

      <main id="main">
        {/* ── Hero ── */}
        <section className="ln-hero" aria-labelledby="ln-hero-title">
          <div className="ln-hero-glow" aria-hidden="true" />
          <div className="ln-wrap ln-hero-grid">
            <div className="ln-hero-top">
              <p className="ln-pill"><span className="ln-live-dot" aria-hidden="true" />{t("landing.hero_kicker")}</p>
              <h1 id="ln-hero-title" className="ln-h1">
                {t("landing.hero_title")} <span className="ln-accent">{t("landing.hero_title_accent")}</span>
              </h1>
            </div>
            <div className="ln-hero-robot">
              <HeroStage dark={isDark} label={t("landing.robot_label")} chip={t("landing.robot_chip")} />
            </div>
            <div className="ln-hero-bottom">
              <p className="ln-lead">{t("landing.hero_sub")}</p>
              <div className="ln-ctas">
                <Link to="/signup" className="ln-btn ln-btn-primary ln-btn-lg">
                  {t("landing.hero_cta", { days })}
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12h14" /><path d="m12 5 7 7-7 7" /></svg>
                </Link>
                <Link to="/try" className="ln-btn ln-btn-ghost ln-btn-lg">{t("landing.hero_cta2")}</Link>
              </div>
              <p className="ln-note">{t("landing.hero_note")}</p>
            </div>
          </div>

          {/* True numbers only */}
          <div className="ln-wrap">
            <dl className="ln-stats" aria-label={t("landing.stats_label")}>
              {[
                [t("landing.stat_code_num", { n: n(5) }), t("landing.stat_code")],
                [t("landing.stat_data_num", { n: n(4) }), t("landing.stat_data")],
                [t("landing.stat_trial_num", { n: days }), t("landing.stat_trial")],
                [t("landing.stat_pay_num"), t("landing.stat_pay")],
              ].map(([num, label]) => (
                <div key={label} className="ln-stat">
                  <dt>{num}</dt>
                  <dd>{label}</dd>
                </div>
              ))}
            </dl>
          </div>
        </section>

        {/* ── Made for Bangladesh ── */}
        <section className="ln-made" aria-label={t("landing.made_title")}>
          <div className="ln-wrap ln-made-row">
            <p className="ln-made-title">{t("landing.made_title")}</p>
            <ul className="ln-made-list">
              {["made_1", "made_2", "made_3", "made_4", "made_5"].map((k) => (
                <li key={k}>{t(`landing.${k}`)}</li>
              ))}
            </ul>
          </div>
        </section>

        {/* ── Courses (published course pages, from the course admin) ── */}
        {courses.length > 0 && (
          <section id="courses" className="ln-section" aria-labelledby="ln-courses-title">
            <div className="ln-wrap">
              <SectionHead id="ln-courses-title" kicker={t("course.landing_kicker")} title={t("course.landing_title")} sub={t("course.landing_sub")} />
              <div className="cr-grid">
                {courses.map((c) => <CourseCard key={c.id} course={c} />)}
              </div>
            </div>
          </section>
        )}

        {/* ── Industrial track: the path to industry tools, with real lab code ── */}
        <IndustrialTrack days={days} />

        {/* ── Features ── */}
        <section id="features" className="ln-section" aria-labelledby="ln-features-title">
          <div className="ln-wrap">
            <SectionHead id="ln-features-title" kicker={t("landing.features_kicker")} title={t("landing.features_title")} sub={t("landing.features_sub")} />
            <div className="ln-features">
              {FEATURES.map((f) => (
                <article key={f.key} className="ln-feature" style={{ "--c": f.color }}>
                  <span className="ln-feature-icon" aria-hidden="true">
                    {f.icon ? <Icon name={f.icon} size={22} /> : <ArmGlyph />}
                  </span>
                  <h3 className="ln-h3">{t(`landing.f_${f.key}`)}</h3>
                  <p>{t(`landing.f_${f.key}_d`)}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* ── Parents ── */}
        <section id="parents" className="ln-section ln-band" aria-labelledby="ln-par-title">
          <div className="ln-wrap ln-aud">
            <div className="ln-aud-text">
              <p className="ln-kicker">{t("landing.par_kicker")}</p>
              <h2 id="ln-par-title" className="ln-h2">{t("landing.par_title")}</h2>
              <p className="ln-sub">{t("landing.par_text")}</p>
              <div className="ln-ctas">
                <Link to="/signup?as=parent" className="ln-btn ln-btn-primary">{t("landing.par_cta")}</Link>
              </div>
            </div>
            <div className="ln-aud-card">
              <Bullets items={[t("landing.par_b1"), t("landing.par_b2"), t("landing.par_b3"), t("landing.par_b4"), t("landing.par_b5")]} />
              <p className="ln-price-line">{t("landing.par_price", { day: n(P.allDay), month: tk(P.allMonth) })}</p>
              <p className="ln-price-sub">{t("landing.par_year", { year: tk(P.allYear) })}</p>
            </div>
          </div>
        </section>

        {/* ── Schools ── */}
        <section id="schools" className="ln-section" aria-labelledby="ln-sch-title">
          <div className="ln-wrap ln-aud ln-aud-flip">
            <div className="ln-aud-text">
              <p className="ln-kicker">{t("landing.sch_kicker")}</p>
              <h2 id="ln-sch-title" className="ln-h2">{t("landing.sch_title")}</h2>
              <p className="ln-sub">{t("landing.sch_text")}</p>
              <div className="ln-ctas ln-ctas-wrap">
                <Link to="/schools" className="ln-btn ln-btn-primary">{t("landing.sch_cta")}</Link>
              </div>
              <ContactButtons topic="school" className="ln-contact" />
            </div>
            <div className="ln-aud-card">
              <Bullets items={[t("landing.sch_b1"), t("landing.sch_b2"), t("landing.sch_b3"), t("landing.sch_b4", { days: n(PILOT_DAYS) })]} />
              <p className="ln-price-line">{t("landing.sch_price", { seat: tk(P.seat) })}</p>
            </div>
          </div>
        </section>

        {/* ── University students / job seekers, and teachers / clubs ── */}
        <section className="ln-section ln-band" aria-label={`${t("landing.job_kicker")} · ${t("landing.tch_kicker")}`}>
          <div className="ln-wrap ln-duo">
            <article className="ln-duo-card" aria-labelledby="ln-job-title">
              <p className="ln-kicker">{t("landing.job_kicker")}</p>
              <h2 id="ln-job-title" className="ln-h2 ln-h2-sm">{t("landing.job_title")}</h2>
              <p className="ln-sub">{t("landing.job_text")}</p>
              <Bullets items={[t("landing.job_b1"), t("landing.job_b2"), t("landing.job_b3"), t("landing.job_b4")]} />
              <p className="ln-price-line">{t("landing.job_price", { price: tk(P.dataMonth) })}</p>
              <p className="ln-fine">{t("landing.job_note")}</p>
              <Link to="/signup?as=student" className="ln-btn ln-btn-primary">{t("landing.job_cta")}</Link>
            </article>
            <article className="ln-duo-card" aria-labelledby="ln-tch-title">
              <p className="ln-kicker">{t("landing.tch_kicker")}</p>
              <h2 id="ln-tch-title" className="ln-h2 ln-h2-sm">{t("landing.tch_title")}</h2>
              <p className="ln-sub">{t("landing.tch_text")}</p>
              <Bullets items={[t("landing.tch_b1"), t("landing.tch_b2"), t("landing.tch_b3")]} />
              <Link to="/schools" className="ln-btn ln-btn-ghost">{t("landing.tch_cta")}</Link>
            </article>
          </div>
        </section>

        {/* ── How it works ── */}
        <section id="how" className="ln-section" aria-labelledby="ln-how-title">
          <div className="ln-wrap">
            <SectionHead id="ln-how-title" kicker={t("landing.how_kicker")} title={t("landing.how_title")} />
            <ol className="ln-steps">
              {[
                [t("landing.how_1"), t("landing.how_1_d")],
                [t("landing.how_2"), t("landing.how_2_d", { days })],
                [t("landing.how_3"), t("landing.how_3_d")],
              ].map(([title, desc], i) => (
                <li key={title} className="ln-step">
                  <span className="ln-step-num" aria-hidden="true">{n(i + 1)}</span>
                  <h3 className="ln-h3">{title}</h3>
                  <p>{desc}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* ── Pricing preview ── */}
        <section id="pricing" className="ln-section ln-band" aria-labelledby="ln-pr-title">
          <div className="ln-wrap">
            <SectionHead id="ln-pr-title" kicker={t("landing.pr_kicker")} title={t("landing.pr_title")} sub={t("landing.pr_sub", { days })} />
            <PricingPreview catalog={catalog} error={catalogError} />
            <p className="ln-pr-more">
              {t("landing.pr_more")} <Link to="/pricing">{t("landing.pr_all")}</Link> · <Link to="/pricing/build">{t("landing.pr_build")}</Link>
            </p>
            <div className="ln-trial">
              <div>
                <h3 className="ln-h3">{t("landing.trial_title", { days })}</h3>
                <p>{t("landing.trial_text")}</p>
              </div>
              <Link to="/signup" className="ln-btn ln-btn-primary">{t("landing.hero_cta", { days })}</Link>
            </div>
          </div>
        </section>

        {/* ── FAQ ── */}
        <section id="faq" className="ln-section" aria-labelledby="ln-faq-title">
          <div className="ln-wrap ln-faq-wrap">
            <SectionHead id="ln-faq-title" kicker={t("landing.faq_kicker")} title={t("landing.faq_title")} />
            <div className="ln-faq">
              {[
                ["pay", {}],
                ["lang", {}],
                ["device", {}],
                ["kit", {}],
                ["ind", {}],
                ["parent", {}],
                ["school", { days: n(PILOT_DAYS), seat: tk(P.seat) }],
                ["free", { days }],
              ].map(([k, vars]) => (
                <details key={k} className="ln-faq-item">
                  <summary>{t(`landing.faq_${k}_q`)}</summary>
                  <p>{t(`landing.faq_${k}_a`, vars)}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        {/* ── Final CTA ── */}
        <section className="ln-section ln-final" aria-labelledby="ln-cta-title">
          <div className="ln-wrap">
            <div className="ln-final-card">
              <h2 id="ln-cta-title" className="ln-h2">{t("landing.cta_title")}</h2>
              <p className="ln-sub">{t("landing.cta_text", { days })}</p>
              <div className="ln-ctas ln-ctas-center">
                <Link to="/signup" className="ln-btn ln-btn-primary ln-btn-lg">{t("landing.hero_cta", { days })}</Link>
                <Link to="/try" className="ln-btn ln-btn-ghost ln-btn-lg">{t("landing.hero_cta2")}</Link>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="ln-footer">
        <div className="ln-wrap">
          <div className="ln-foot-grid">
            <div className="ln-foot-brand">
              <Link to="/" className="ln-brand" aria-label={t("landing.home")}>
                <Brand />
              </Link>
              <p>{t("landing.foot_desc")}</p>
            </div>
            <nav className="ln-foot-col" aria-label={t("landing.foot_explore")}>
              <h2>{t("landing.foot_explore")}</h2>
              <Link to="/try">{t("landing.nav_try")}</Link>
              <a href="#pricing">{t("landing.nav_pricing")}</a>
              <Link to="/schools">{t("landing.nav_schools")}</Link>
              <a href="#parents">{t("landing.nav_parents")}</a>
              <Link to="/privacy">{t("landing.foot_privacy")}</Link>
            </nav>
            <nav className="ln-foot-col" aria-label={t("landing.foot_account")}>
              <h2>{t("landing.foot_account")}</h2>
              <Link to="/login">{t("landing.sign_in")}</Link>
              <Link to="/signup">{t("landing.foot_create")}</Link>
            </nav>
            <div className="ln-foot-col">
              <h2>{t("landing.foot_contact")}</h2>
              <ContactButtons variant="links" />
            </div>
          </div>
          <div className="ln-foot-bottom">
            <span>{t("landing.foot_copy", { year: n(year) })}</span>
            <span>{t("landing.foot_made")}</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
