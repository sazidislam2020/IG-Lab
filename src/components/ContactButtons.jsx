// WhatsApp / email / phone buttons, from Site settings (contact_whatsapp,
// footer_contact_email, contact_phone). WhatsApp falls back to the admin
// number so there is always a way to reach us.
//
//   <ContactButtons topic="school" />      prefilled WhatsApp text for schools
//   <ContactButtons variant="links" />     plain text links (footers)
import { useEffect, useState } from "react";
import { supabase } from "../lib/supabase";
import { useLang } from "../i18n/LanguageContext";
import { track } from "../lib/analytics";
import { ADMIN } from "./AdminContact";
import "./ContactButtons.css";

let cache = null;
export async function loadContact() {
  if (cache) return cache;
  const { data } = await supabase
    .from("site_settings")
    .select("setting_key, setting_value")
    .in("setting_key", ["contact_whatsapp", "footer_contact_email", "contact_phone"]);
  const m = Object.fromEntries((data || []).map((r) => [r.setting_key, (r.setting_value || "").trim()]));
  const wa = (m.contact_whatsapp || "").replace(/\D/g, "") || ADMIN.waHref.replace(/\D/g, "");
  cache = { whatsapp: wa, email: m.footer_contact_email || "", phone: m.contact_phone || "" };
  return cache;
}

export function useContact() {
  const [c, setC] = useState(cache);
  useEffect(() => {
    let live = true;
    loadContact().then((v) => live && setC(v), () => {});
    return () => { live = false; };
  }, []);
  return c;
}

const WA_TEXT = {
  en: {
    general: "Hi Ignite Lab, I have a question.",
    school: "Hi Ignite Lab, I'd like to know about the school plan / a free pilot for our school.",
    parent: "Hi Ignite Lab, I'm a parent and I have a question about the courses.",
  },
  bn: {
    general: "হ্যালো Ignite Lab, আমার একটা প্রশ্ন আছে।",
    school: "হ্যালো Ignite Lab, আমাদের স্কুলের জন্য স্কুল প্ল্যান / ফ্রি পাইলট সম্পর্কে জানতে চাই।",
    parent: "হ্যালো Ignite Lab, আমি একজন অভিভাবক, কোর্স নিয়ে জানতে চাই।",
  },
};

export default function ContactButtons({ topic = "general", variant = "buttons", className = "" }) {
  const c = useContact();
  const { lang, t } = useLang();
  if (!c) return null;
  const text = encodeURIComponent((WA_TEXT[lang] || WA_TEXT.en)[topic] || WA_TEXT.en.general);
  const waHref = `https://wa.me/${c.whatsapp}?text=${text}`;
  const click = (via) => () => track("contact_click", { via, topic });

  return (
    <div className={`contact-btns contact-${variant} ${className}`}>
      <a className="contact-btn contact-wa" href={waHref} target="_blank" rel="noreferrer" onClick={click("whatsapp")}>
        <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm0 18.2a8.2 8.2 0 0 1-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.2-.4.3-.4.8-1.3.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.2 5.2 0 0 0 1.1 2.7 11.8 11.8 0 0 0 4.5 4c1.7.7 2.3.8 3.2.6.5-.1 1.5-.6 1.7-1.2.2-.6.2-1.1.2-1.2-.1-.1-.3-.2-.5-.3z"/></svg>
        {t("common.whatsapp_us")}
      </a>
      {c.email && (
        <a className="contact-btn" href={`mailto:${c.email}?subject=${encodeURIComponent(topic === "school" ? "School plan" : "Ignite Lab")}`} onClick={click("email")}>
          {variant === "links" ? c.email : t("common.email_us")}
        </a>
      )}
      {c.phone && (
        <a className="contact-btn" href={`tel:${c.phone.replace(/[^\d+]/g, "")}`} onClick={click("phone")}>
          {variant === "links" ? c.phone : t("common.call_us")}
        </a>
      )}
      {variant === "buttons" && (c.email || c.phone) && (
        <span className="contact-plain">{[c.phone, c.email].filter(Boolean).join(" · ")}</span>
      )}
    </div>
  );
}
