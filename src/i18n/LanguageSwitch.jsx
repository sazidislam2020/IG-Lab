// A small "বাংলা / English" button. Pass className/style to fit the header it sits in.
import { useLang } from "./LanguageContext";
import { track } from "../lib/analytics";
import "../components/ContactButtons.css";

export default function LanguageSwitch({ className = "", style, compact = false }) {
  const { lang, toggle, t } = useLang();
  return (
    <button
      type="button"
      className={`lang-switch ${className}`}
      style={style}
      onClick={() => { track("lang_switch", { to: lang === "bn" ? "en" : "bn" }); toggle(); }}
      aria-label={t("common.switch_label")}
      title={t("common.switch_label")}
      lang={lang === "bn" ? "en" : "bn"}
    >
      {compact ? (lang === "bn" ? "EN" : "বাং") : t("common.switch_to")}
    </button>
  );
}
