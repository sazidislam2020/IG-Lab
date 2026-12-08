// Every area's strings, keyed by area name: t("landing.hero_title").
// Each area lives in its own file under ./strings so pages can be
// translated without touching one shared file.
import common from "./strings/common";
import auth from "./strings/auth";
import landing from "./strings/landing";
import tryStrings from "./strings/try";
import school from "./strings/school";
import parent from "./strings/parent";
import app from "./strings/app";
import billing from "./strings/billing";
import growth from "./strings/growth";
import course from "./strings/course";
import drone from "./strings/drone";
import robot from "./strings/robot";

export const LANGS = ["en", "bn"];

export const AREAS = { common, auth, landing, try: tryStrings, school, parent, app, billing, growth, course, drone, robot };

/** Look a key up: "area.key". Falls back to English, then to the key. */
export function lookup(lang, key, vars) {
  const dot = key.indexOf(".");
  const area = AREAS[key.slice(0, dot)];
  const k = key.slice(dot + 1);
  let s = area?.[lang]?.[k];
  if (s == null) s = area?.en?.[k];
  if (s == null) {
    if (import.meta.env?.DEV) console.warn(`[i18n] missing string: ${key}`);
    return key;
  }
  if (vars) s = s.replace(/\{(\w+)\}/g, (m, v) => (vars[v] != null ? String(vars[v]) : m));
  return s;
}

/** Bangla digits for numbers shown in Bangla text. */
const BN_DIGITS = "০১২৩৪৫৬৭৮৯";
export function localDigits(lang, value) {
  const s = String(value);
  return lang === "bn" ? s.replace(/[0-9]/g, (d) => BN_DIGITS[d]) : s;
}
