// English / Bangla. The choice is kept in localStorage and, for signed-in
// people, on their profile (preferred_lang) so emails can follow it later.
//
//   const { lang, setLang, t, n } = useLang();
//   t("landing.hero_title")            -> text in the current language
//   t("common.per_month")              -> shared words
//   t("billing.save_x", { x: "৳900" }) -> {x} is filled in
//   n(449)                             -> "449" or "৪৪৯"
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { lookup, localDigits } from "./index";

const KEY = "ignite_lang";
const LangContext = createContext(null);

function initialLang() {
  try {
    const url = new URLSearchParams(window.location.search).get("lang");
    if (url === "bn" || url === "en") return url;
    const saved = localStorage.getItem(KEY);
    if (saved === "bn" || saved === "en") return saved;
  } catch { /* private mode */ }
  return "en";
}

export function LanguageProvider({ children, onChange }) {
  const [lang, setLangState] = useState(initialLang);

  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dataset.lang = lang;
  }, [lang]);

  const setLang = useCallback((next) => {
    if (next !== "en" && next !== "bn") return;
    setLangState(next);
    try { localStorage.setItem(KEY, next); } catch { /* ignore */ }
    onChange?.(next);
  }, [onChange]);

  const value = useMemo(() => ({
    lang,
    setLang,
    toggle: () => setLang(lang === "bn" ? "en" : "bn"),
    t: (key, vars) => lookup(lang, key, vars),
    n: (v) => localDigits(lang, v),
  }), [lang, setLang]);

  return <LangContext.Provider value={value}>{children}</LangContext.Provider>;
}

export function useLang() {
  const ctx = useContext(LangContext);
  if (!ctx) {
    // Outside the provider (tests, isolated renders): English.
    return { lang: "en", setLang: () => {}, toggle: () => {}, t: (k, v) => lookup("en", k, v), n: (v) => String(v) };
  }
  return ctx;
}
