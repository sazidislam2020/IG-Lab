// /try: taste every part of Ignite Lab with no sign-up. Each tab is a small,
// real version that runs only in this browser (nothing is saved; the only
// network calls are track() events). Tastes load on demand.
import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import LogoMark from "../components/brand/LogoMark";
import LanguageSwitch from "../i18n/LanguageSwitch";
import { useLang } from "../i18n/LanguageContext";
import { useTheme } from "../contexts/ThemeContext";
import { track } from "../lib/analytics";
import "../components/try/try.css";

const RobotTaste = lazy(() => import("../components/try/RobotTaste"));
const CodeTaste = lazy(() => import("../components/try/CodeTaste"));
const DataTaste = lazy(() => import("../components/try/DataTaste"));
const QuizTaste = lazy(() => import("../components/try/QuizTaste"));
const PreviewTaste = lazy(() => import("../components/try/PreviewTaste"));

const TABS = [
  { id: "robot", C: RobotTaste },
  { id: "code", C: CodeTaste },
  { id: "data", C: DataTaste },
  { id: "course", C: QuizTaste },
  { id: "more", C: PreviewTaste },
];

const fromHash = () => {
  const h = typeof window !== "undefined" ? window.location.hash.slice(1) : "";
  return TABS.some((x) => x.id === h) ? h : "robot";
};

export default function Try() {
  const { t } = useLang();
  const { colors: c, isDark } = useTheme();
  const [tab, setTab] = useState(fromHash);
  const viewed = useRef(false);
  const panelTop = useRef(null);
  const tabRefs = useRef({});

  useEffect(() => {
    if (viewed.current) return;
    viewed.current = true;
    track("try_view");
  }, []);

  // links like /try#data also work while the page is open
  useEffect(() => {
    const on = () => setTab(fromHash());
    window.addEventListener("hashchange", on);
    return () => window.removeEventListener("hashchange", on);
  }, []);

  useEffect(() => {
    document.title = `${t("try.page_title")} · Ignite Lab`;
  }, [t]);

  const open = (id, { scroll = false, focus = false } = {}) => {
    setTab(id);
    try { window.history.replaceState(null, "", `#${id}`); } catch { /* ignore */ }
    if (scroll) panelTop.current?.scrollIntoView({ block: "start" });
    if (focus) tabRefs.current[id]?.focus();
  };

  const onTabKey = (e) => {
    const i = TABS.findIndex((x) => x.id === tab);
    let j = -1;
    if (e.key === "ArrowRight") j = (i + 1) % TABS.length;
    else if (e.key === "ArrowLeft") j = (i - 1 + TABS.length) % TABS.length;
    else if (e.key === "Home") j = 0;
    else if (e.key === "End") j = TABS.length - 1;
    if (j < 0) return;
    e.preventDefault();
    open(TABS[j].id, { focus: true });
  };

  const idx = TABS.findIndex((x) => x.id === tab);
  const next = TABS[(idx + 1) % TABS.length];
  const Current = TABS[idx].C;

  const vars = {
    "--try-bg": c.bg,
    "--try-surface": c.surface,
    "--try-card": c.card,
    "--try-border": c.border,
    "--try-border-strong": c.borderLight,
    "--try-txt": c.txt,
    "--try-txt2": c.txtSec,
    "--try-dim": c.txtDim,
    "--try-accent": c.accent,
    "--try-accent-ink": c.accentInk,
    "--try-link": c.accentLink,
    "--try-ok": c.success,
    "--try-bad": c.danger,
    "--try-shadow": c.shadow,
  };

  return (
    <div className={`try ${isDark ? "try-dark" : "try-light"}`} style={vars}>
      <header className="try-top">
        <Link to="/" className="try-logo" aria-label={t("try.home")}>
          <LogoMark size={30} />
          <span>Ignite Lab</span>
        </Link>
        <div className="try-top-right">
          <LanguageSwitch compact className="try-lang" />
          <Link to="/login" className="try-signin">{t("common.sign_in")}</Link>
        </div>
      </header>

      <main className="try-main">
        <section className="try-hero">
          <h1>{t("try.title")}</h1>
          <p>{t("try.sub")}</p>
        </section>

        <div className="try-tabs" role="tablist" aria-label={t("try.tabs_label")} ref={panelTop}>
          {TABS.map((x) => (
            <button
              key={x.id}
              id={`try-tab-${x.id}`}
              ref={(el) => { tabRefs.current[x.id] = el; }}
              type="button"
              role="tab"
              aria-selected={tab === x.id}
              aria-controls="try-panel"
              tabIndex={tab === x.id ? 0 : -1}
              className={`try-tab${tab === x.id ? " is-on" : ""}`}
              onClick={() => open(x.id)}
              onKeyDown={onTabKey}
            >
              {t(`try.tab_${x.id}`)}
            </button>
          ))}
        </div>

        <section id="try-panel" className="try-panel" role="tabpanel" aria-labelledby={`try-tab-${tab}`}>
          <h2 className="try-panel-h">{t(`try.${tab}_h`)}</h2>
          <p className="try-panel-sub">{t(`try.${tab}_sub`)}</p>
          <Suspense fallback={<p className="try-dim try-loading">{t("common.loading")}</p>}>
            <Current />
          </Suspense>
        </section>

        <section className="try-cta" aria-labelledby="try-cta-h">
          <h2 id="try-cta-h">{t(`try.cta_${tab}`)}</h2>
          <p>{t("try.cta_sub")}</p>
          <div className="try-cta-row">
            <Link to="/signup" className="try-btn try-btn-primary try-btn-big">{t("try.cta_trial")}</Link>
            <Link to="/pricing" className="try-btn try-btn-big">{t("try.cta_prices")}</Link>
          </div>
          <button type="button" className="try-next" onClick={() => open(next.id, { scroll: true })}>
            {t("try.next_taste", { name: t(`try.tab_${next.id}`) })} →
          </button>
        </section>
      </main>

      <footer className="try-foot">
        <Link to="/">{t("try.home")}</Link>
        <Link to="/pricing">{t("common.pricing")}</Link>
        <Link to="/schools">{t("common.for_schools")}</Link>
        <Link to="/privacy">{t("try.privacy")}</Link>
      </footer>
    </div>
  );
}
