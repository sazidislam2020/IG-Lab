// Landing page header: logo, section links, language and theme switches,
// sign in / get started. Below 1024 px the links move into a menu panel.
import { useEffect, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { useAuth } from "../../contexts/AuthContext";
import { useTheme } from "../../contexts/ThemeContext";
import { useLang } from "../../i18n/LanguageContext";
import LanguageSwitch from "../../i18n/LanguageSwitch";
import LogoMark from "../brand/LogoMark";
import Icon from "../Icon";

export function Brand() {
  return (
    <>
      <LogoMark size={30} />
      <span className="ln-brand-name">Ignite Lab</span>
    </>
  );
}

function ThemeButton({ className = "" }) {
  const { isDark, toggleTheme } = useTheme();
  const { t } = useLang();
  const label = isDark ? t("landing.theme_light") : t("landing.theme_dark");
  return (
    <button type="button" className={`ln-icon-btn ${className}`} onClick={toggleTheme} aria-label={label} title={label}>
      <Icon name={isDark ? "sun" : "moon"} size={18} />
    </button>
  );
}

export default function LandingHeader() {
  const { t } = useLang();
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const toggleRef = useRef(null);
  const panelRef = useRef(null);

  useEffect(() => {
    // The app's CSS can make #root (not the window) the scroll container,
    // so watch both.
    const root = document.getElementById("root");
    const onScroll = () => setScrolled(Math.max(window.scrollY, root ? root.scrollTop : 0) > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    root?.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      root?.removeEventListener("scroll", onScroll);
    };
  }, []);

  // Menu open: Escape closes it, focus goes into it, page doesn't scroll.
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => {
      if (e.key === "Escape") {
        setOpen(false);
        toggleRef.current?.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    // Lock whichever element scrolls (the window or #root).
    const locked = [document.body, document.getElementById("root")].filter(Boolean);
    const prev = locked.map((el) => el.style.overflow);
    locked.forEach((el) => (el.style.overflow = "hidden"));
    panelRef.current?.querySelector("a, button")?.focus();
    return () => {
      document.removeEventListener("keydown", onKey);
      locked.forEach((el, i) => (el.style.overflow = prev[i]));
    };
  }, [open]);

  // Close the menu if the screen grows past the breakpoint.
  useEffect(() => {
    const mq = window.matchMedia("(min-width: 1024px)");
    const onChange = () => mq.matches && setOpen(false);
    mq.addEventListener?.("change", onChange);
    return () => mq.removeEventListener?.("change", onChange);
  }, []);

  const close = () => setOpen(false);
  const { user } = useAuth();
  // Section links jump within the home page; elsewhere (a course page) they go to the home page first.
  const home = useLocation().pathname === "/" ? "" : "/";
  const links = [
    ["#courses", t("course.landing_kicker")],
    ["#features", t("landing.nav_features")],
    ["#industrial", t("landing.nav_industrial")],
    ["#parents", t("landing.nav_parents")],
    ["#schools", t("landing.nav_schools")],
    ["#pricing", t("landing.nav_pricing")],
  ];

  // The menu is a sibling of <header>, not a child: the header's
  // backdrop-filter would make it the box a fixed child is placed in.
  return (
    <>
      <header className={`ln-header${scrolled ? " ln-header-scrolled" : ""}`}>
        <div className="ln-wrap ln-header-row">
          <Link to="/" className="ln-brand" aria-label={t("landing.home")}>
            <Brand />
          </Link>

          <nav className="ln-nav" aria-label={t("landing.nav_label")}>
            {links.map(([href, label]) => (
              <a key={href} href={home + href}>
                {label}
              </a>
            ))}
            <Link to="/try">{t("landing.nav_try")}</Link>
          </nav>

          <div className="ln-header-actions">
            <LanguageSwitch compact className="ln-lang" />
            <ThemeButton className="ln-desk" />
            {user ? (
              <Link to="/dashboard" className="ln-btn ln-btn-primary ln-btn-sm ln-desk">
                {t("course.my_dashboard")}
              </Link>
            ) : (
              <>
                <Link to="/login" className="ln-btn ln-btn-text ln-desk">
                  {t("landing.sign_in")}
                </Link>
                <Link to="/signup" className="ln-btn ln-btn-primary ln-btn-sm ln-desk">
                  {t("landing.get_started")}
                </Link>
              </>
            )}
            <button
              ref={toggleRef}
              type="button"
              className="ln-icon-btn ln-menu-btn"
              aria-expanded={open}
              aria-controls="ln-menu"
              aria-label={open ? t("landing.menu_close") : t("landing.menu_open")}
              onClick={() => setOpen((v) => !v)}
            >
              <Icon name={open ? "x" : "menu"} size={20} />
            </button>
          </div>
        </div>
      </header>

      {open && (
        <div id="ln-menu" ref={panelRef} className="ln-menu">
          <nav aria-label={t("landing.nav_label")}>
            {links.map(([href, label]) => (
              <a key={href} href={home + href} onClick={close}>
                {label}
              </a>
            ))}
            <Link to="/try" onClick={close}>
              {t("landing.nav_try")}
            </Link>
          </nav>
          <div className="ln-menu-row">
            <span>{t("landing.theme")}</span>
            <ThemeButton />
          </div>
          <div className="ln-menu-ctas">
            {user ? (
              <Link to="/dashboard" className="ln-btn ln-btn-primary ln-btn-block" onClick={close}>
                {t("course.my_dashboard")}
              </Link>
            ) : (
              <>
                <Link to="/signup" className="ln-btn ln-btn-primary ln-btn-block" onClick={close}>
                  {t("landing.get_started")}
                </Link>
                <Link to="/login" className="ln-btn ln-btn-ghost ln-btn-block" onClick={close}>
                  {t("landing.sign_in")}
                </Link>
              </>
            )}
          </div>
        </div>
      )}
    </>
  );
}
