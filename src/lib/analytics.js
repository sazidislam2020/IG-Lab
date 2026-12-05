// Analytics, in two layers:
//  1. Our own events (track()) go to Supabase -> analytics_events through
//     the track_event RPC. They hold no personal data beyond a random
//     visitor id, so they run for everyone; Admin -> Growth reads them.
//  2. Meta Pixel and Google Analytics load only after the visitor accepts
//     analytics cookies (ConsentBanner), and only if their ids are set in
//     Site settings (meta_pixel_id, ga_measurement_id).
//
// Also remembers ?ref=CODE (referral partner) and utm_* for 60 days so the
// sign-up can save them.
import { supabase } from "./supabase";

const ANON_KEY = "ignite_anon_id";
const REF_KEY = "ignite_ref";
const UTM_KEY = "ignite_utm";
const CONSENT_KEY = "ignite_consent"; // "yes" | "no"
const KEEP_MS = 60 * 24 * 3600 * 1000;

const store = {
  get(k) { try { return localStorage.getItem(k); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch { /* ignore */ } },
};

export function anonId() {
  let id = store.get(ANON_KEY);
  if (!id) {
    id = (crypto.randomUUID?.() || String(Math.random()).slice(2) + Date.now()).replace(/-/g, "").slice(0, 32);
    store.set(ANON_KEY, id);
  }
  return id;
}

function readKept(key) {
  try {
    const v = JSON.parse(store.get(key) || "null");
    if (v && Date.now() - v.at < KEEP_MS) return v.value;
  } catch { /* ignore */ }
  return null;
}

/** Call once on app start: keeps ?ref= and utm_* from the landing URL. */
export function captureAttribution() {
  try {
    const q = new URLSearchParams(window.location.search);
    const ref = (q.get("ref") || "").trim().toUpperCase();
    if (/^[A-Z0-9_-]{3,24}$/.test(ref)) store.set(REF_KEY, JSON.stringify({ value: ref, at: Date.now() }));
    const utm = {};
    for (const k of ["source", "medium", "campaign", "content"]) {
      const v = q.get(`utm_${k}`);
      if (v) utm[k] = v.slice(0, 80);
    }
    if (!utm.source && q.get("fbclid")) utm.source = "facebook";
    if (Object.keys(utm).length) store.set(UTM_KEY, JSON.stringify({ value: utm, at: Date.now() }));
  } catch { /* ignore */ }
}

export const getRef = () => readKept(REF_KEY);
export const getUtm = () => readKept(UTM_KEY) || {};

const currentLang = () => (document.documentElement.lang === "bn" ? "bn" : "en");

// Event name -> Meta Pixel standard event, where one fits.
const PIXEL_EVENTS = {
  signup_done: "CompleteRegistration",
  trial_started: "StartTrial",
  checkout_view: "InitiateCheckout",
  payment_submitted: "Purchase",
  school_form_sent: "Lead",
  contact_click: "Contact",
};

/** Record an event. Never throws, never blocks the page. */
export function track(name, props = {}) {
  try {
    supabase.rpc("track_event", {
      p_name: name,
      p_anon: anonId(),
      p_path: window.location.pathname,
      p_props: props,
      p_utm: getUtm(),
      p_ref: getRef(),
      p_lang: currentLang(),
    }).then(() => {}, () => {});
    if (window.fbq && PIXEL_EVENTS[name]) {
      const p = {};
      if (props.value != null) { p.value = Number(props.value); p.currency = props.currency || "BDT"; }
      window.fbq("track", PIXEL_EVENTS[name], p);
    }
    if (window.gtag) window.gtag("event", name, props);
  } catch { /* analytics must never break the app */ }
}

// ---- consent and third-party tags -----------------------------------
export const getConsent = () => store.get(CONSENT_KEY); // null = not asked yet
export function setConsent(yes) {
  store.set(CONSENT_KEY, yes ? "yes" : "no");
  if (yes) loadTags();
}

let tagIds = null;
let loaded = false;

/** Ids come from site_settings; fetched once. */
async function fetchTagIds() {
  if (tagIds) return tagIds;
  const { data } = await supabase
    .from("site_settings")
    .select("setting_key, setting_value")
    .in("setting_key", ["meta_pixel_id", "ga_measurement_id"]);
  tagIds = Object.fromEntries((data || []).map((r) => [r.setting_key, (r.setting_value || "").trim()]));
  return tagIds;
}

/** True if any third-party tag is configured (so the banner is worth showing). */
export async function tagsConfigured() {
  try {
    const ids = await fetchTagIds();
    return Boolean(ids.meta_pixel_id || ids.ga_measurement_id);
  } catch { return false; }
}

export async function loadTags() {
  if (loaded || getConsent() !== "yes") return;
  loaded = true;
  let ids;
  try { ids = await fetchTagIds(); } catch { return; }
  const pixel = /^\d{6,20}$/.test(ids.meta_pixel_id || "") ? ids.meta_pixel_id : null;
  const ga = /^G-[A-Z0-9]{4,16}$/.test(ids.ga_measurement_id || "") ? ids.ga_measurement_id : null;
  if (pixel && !window.fbq) {
    /* eslint-disable */
    !function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};
    if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;
    t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');
    /* eslint-enable */
    window.fbq("init", pixel);
    window.fbq("track", "PageView");
  }
  if (ga && !window.gtag) {
    const s = document.createElement("script");
    s.async = true;
    s.src = `https://www.googletagmanager.com/gtag/js?id=${ga}`;
    document.head.appendChild(s);
    window.dataLayer = window.dataLayer || [];
    window.gtag = function gtag() { window.dataLayer.push(arguments); };
    window.gtag("js", new Date());
    window.gtag("config", ga);
  }
}

/** For single-page navigation: one page_view per route change. */
export function trackPage(path) {
  track(path === "/" ? "landing_view" : "page_view", {});
  if (window.fbq) window.fbq("track", "PageView");
  if (window.gtag) window.gtag("event", "page_view", { page_path: path });
}
