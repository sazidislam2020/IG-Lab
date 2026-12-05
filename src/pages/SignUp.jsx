import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";
import { useTheme } from "../contexts/ThemeContext";
import LogoMark from "../components/brand/LogoMark";
import ContactButtons from "../components/ContactButtons";
import LanguageSwitch from "../i18n/LanguageSwitch";
import { useLang } from "../i18n/LanguageContext";
import { getRef, getUtm, track } from "../lib/analytics";

const TYPES = ["student", "parent", "teacher", "school"];
const GRADES = [
  ...Array.from({ length: 12 }, (_, i) => `class_${i + 1}`),
  "university",
  "job_seeker",
  "other",
];
const PHONE_RE = /^\+?[0-9 ()-]{6,20}$/;

export default function SignUp() {
  const [params] = useSearchParams();
  const asParam = params.get("as");
  const [accountType, setAccountType] = useState(TYPES.includes(asParam) ? asParam : "student");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [grade, setGrade] = useState("");
  const [phone, setPhone] = useState("");
  const [school, setSchool] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);
  const [loading, setLoading] = useState(false);
  const { signUp } = useAuth();
  const { colors: th } = useTheme();
  const { t, lang, n } = useLang();
  const styles = makeStyles(th);
  const ref = getRef();

  useEffect(() => { track("signup_view", { as: asParam || "" }); }, [asParam]);

  const gradeLabel = (g) =>
    g.startsWith("class_") ? t("auth.grade_class", { n: n(g.slice(6)) })
      : g === "university" ? t("auth.grade_university")
      : g === "job_seeker" ? t("auth.grade_job") : t("auth.grade_other");

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    if (password !== confirmPassword) return setError(t("auth.mismatch"));
    if (password.length < 6) return setError(t("auth.too_short"));
    const cleanPhone = phone.trim();
    if (cleanPhone && !PHONE_RE.test(cleanPhone)) return setError(t("auth.phone_bad"));

    setLoading(true);
    try {
      await signUp(email.trim(), password, fullName.trim(), {
        account_type: accountType,
        grade: accountType === "student" ? grade : "",
        phone: cleanPhone,
        school_name: school.trim(),
        referred_by: ref || "",
        preferred_lang: lang,
      });
      track("signup_done", { as: accountType, grade, source: getUtm().source || "" });
      setSuccess(true);
    } catch (err) {
      setError(err.message || t("auth.signup_failed"));
    } finally {
      setLoading(false);
    }
  }

  const brand = (
    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, marginBottom: 8 }}>
      <Link to="/" style={{ ...styles.brand, marginBottom: 0 }}>
        <LogoMark size={40} style={{ flexShrink: 0 }} />
        <span>
          <span style={styles.brandName}>IGNITE LAB</span>
          <span style={styles.brandTag}>{t("auth.tagline")}</span>
        </span>
      </Link>
      <LanguageSwitch compact style={{ color: th.txtSec }} />
    </div>
  );

  if (success) {
    const nextKey = { student: "done_next_student", parent: "done_next_parent", teacher: "done_next_teacher", school: "done_next_school" }[accountType];
    return (
      <div style={styles.page}>
        <div style={styles.card}>
          {brand}
          <div style={styles.pendingIcon} aria-hidden="true">
            <svg width="44" height="44" viewBox="0 0 24 24" fill="none" stroke={th.accentLink} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="5" width="18" height="14" rx="2"/><polyline points="3 7 12 13 21 7"/></svg>
          </div>
          <h1 style={styles.title}>{t("auth.done_title")}</h1>
          <p style={styles.subtitle}>{t("auth.done_body", { email })}</p>
          <div style={styles.pendingInfo}>
            <p style={{ ...styles.pendingStep, fontWeight: 700 }}>{t("auth.done_next")}</p>
            <p style={styles.pendingStep}>{t(`auth.${nextKey}`)}</p>
            {(accountType === "school" || accountType === "teacher") && (
              <Link to="/schools#request" style={styles.link}>{t("auth.school_pilot")}</Link>
            )}
          </div>
          <p style={{ ...styles.subtitle, marginTop: 18, fontSize: 13 }}>{t("auth.done_spam")}</p>
          <div style={{ margin: "4px 0 18px", color: th.txt }}><ContactButtons topic={accountType === "school" ? "school" : accountType === "parent" ? "parent" : "general"} /></div>
          <Link to="/login" style={{ ...styles.button, marginTop: 8 }}>
            {t("auth.go_sign_in")}
          </Link>
        </div>
      </div>
    );
  }

  const typeHints = { student: "as_student_hint", parent: "as_parent_hint", teacher: "as_teacher_hint", school: "as_school_hint" };

  return (
    <div style={styles.page}>
      <div style={styles.card}>
        {brand}

        <h1 style={styles.title}>{t("auth.signup_title")}</h1>
        <p style={styles.subtitle}>{t("auth.signup_sub")}</p>

        <div style={styles.tabs} role="tablist" aria-label={t("auth.tab_new")}>
          <Link to="/login" style={styles.tab} role="tab" aria-selected="false">{t("auth.tab_login")}</Link>
          <span style={styles.tabActive} role="tab" aria-selected="true">{t("auth.tab_new")}</span>
        </div>

        {error && <div style={styles.error} role="alert">{error}</div>}

        <form onSubmit={handleSubmit} style={styles.form}>
          <fieldset style={{ border: 0, padding: 0, margin: 0 }}>
            <legend style={{ ...styles.label, marginBottom: 8 }}>{t("auth.i_am")}</legend>
            <style>{".signup-type:focus-within{outline:2px solid #ff6b2b;outline-offset:2px}"}</style>
            <div style={styles.typeGrid}>
              {TYPES.map((ty) => {
                const on = accountType === ty;
                return (
                  <label key={ty} className="signup-type" style={{ ...styles.typeCard, ...(on ? styles.typeCardOn : null) }}>
                    <input
                      type="radio"
                      name="accountType"
                      value={ty}
                      checked={on}
                      onChange={() => setAccountType(ty)}
                      style={styles.srOnly}
                    />
                    <span style={{ fontWeight: 700, fontSize: 15 }}>{t(`auth.as_${ty}`)}</span>
                    <span style={{ fontSize: 12.5, color: th.txtSec, lineHeight: 1.35 }}>{t(`auth.${typeHints[ty]}`)}</span>
                  </label>
                );
              })}
            </div>
          </fieldset>

          <div style={styles.field}>
            <label htmlFor="signup-name" style={styles.label}>{t("auth.full_name")}</label>
            <input id="signup-name" name="fullName" type="text" autoComplete="name" value={fullName}
              onChange={(e) => setFullName(e.target.value)} required style={styles.input} placeholder={t("auth.full_name_ph")} />
          </div>

          <div style={styles.field}>
            <label htmlFor="signup-email" style={styles.label}>{t("auth.email")}</label>
            <input id="signup-email" name="email" type="email" autoComplete="email" value={email}
              onChange={(e) => setEmail(e.target.value)} required style={styles.input} placeholder="you@example.com" />
          </div>

          {accountType === "student" && (
            <div style={styles.field}>
              <label htmlFor="signup-grade" style={styles.label}>{t("auth.grade")}</label>
              <select id="signup-grade" value={grade} onChange={(e) => setGrade(e.target.value)} required style={styles.input}>
                <option value="" disabled>{t("auth.grade_choose")}</option>
                {GRADES.map((g) => <option key={g} value={g}>{gradeLabel(g)}</option>)}
              </select>
            </div>
          )}

          <div style={styles.field}>
            <label htmlFor="signup-phone" style={styles.label}>
              {t("auth.phone")}{accountType === "student" || accountType === "parent" ? ` (${t("common.optional")})` : ""}
            </label>
            <input id="signup-phone" name="phone" type="tel" inputMode="tel" autoComplete="tel" value={phone}
              onChange={(e) => setPhone(e.target.value)} required={accountType === "school" || accountType === "teacher"}
              style={styles.input} placeholder={t("auth.phone_ph")} aria-describedby="signup-phone-hint" />
            <span id="signup-phone-hint" style={{ fontSize: 12.5, color: th.txtSec }}>{t("auth.phone_hint")}</span>
          </div>

          {accountType !== "parent" && (
            <div style={styles.field}>
              <label htmlFor="signup-school" style={styles.label}>
                {t("auth.school")}{accountType === "student" ? ` (${t("common.optional")})` : ""}
              </label>
              <input id="signup-school" name="school" type="text" autoComplete="organization" value={school}
                onChange={(e) => setSchool(e.target.value)} required={accountType === "school"}
                style={styles.input} placeholder={t("auth.school_ph")} />
            </div>
          )}

          <div style={styles.field}>
            <label htmlFor="signup-password" style={styles.label}>{t("auth.password")}</label>
            <input id="signup-password" name="password" type="password" autoComplete="new-password" value={password}
              onChange={(e) => setPassword(e.target.value)} required minLength={6} style={styles.input} placeholder={t("auth.password_ph")} />
          </div>

          <div style={styles.field}>
            <label htmlFor="signup-confirm" style={styles.label}>{t("auth.confirm")}</label>
            <input id="signup-confirm" name="confirmPassword" type="password" autoComplete="new-password" value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)} required style={styles.input} placeholder={t("auth.confirm_ph")} />
          </div>

          {ref && <p style={{ fontSize: 12.5, color: th.txtSec, margin: 0 }}>{t("auth.referred", { code: ref })}</p>}

          <button type="submit" disabled={loading} style={{ ...styles.button, opacity: loading ? 0.6 : 1 }}>
            {loading ? t("auth.creating") : t("auth.create")}
            {!loading && (
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12h14"/><path d="m12 5 7 7-7 7"/></svg>
            )}
          </button>
          <p style={{ fontSize: 12.5, color: th.txtSec, textAlign: "center", margin: 0 }}>
            {t("auth.agree")} <Link to="/privacy" style={styles.link}>{t("auth.privacy")}</Link>
          </p>
        </form>

        <p style={styles.footer}>
          {t("auth.have_account")}{" "}
          <Link to="/login" style={styles.link}>{t("auth.sign_in")}</Link>
        </p>
      </div>
    </div>
  );
}

const makeStyles = (t) => {
  const isLight = t.bg === "#FAFAFA";
  return {
    page: {
      minHeight: "100vh",
      background: t.bg,
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      padding: "48px 20px",
      fontFamily: "Inter, system-ui, sans-serif",
    },
    card: {
      width: "100%",
      maxWidth: 420,
      background: t.card,
      border: `1px solid ${t.border}`,
      borderRadius: 16,
      padding: "40px 32px",
      boxSizing: "border-box",
      boxShadow: isLight ? t.shadow : "none",
    },
    brand: {
      color: t.txt,
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      gap: 10,
      marginBottom: 24,
      textDecoration: "none",
    },
    brandName: {
      display: "block",
      fontFamily: "'Space Grotesk', sans-serif",
      fontWeight: 700,
      fontSize: 15,
      letterSpacing: "-0.02em",
      color: t.txt,
    },
    brandTag: {
      display: "block",
      fontSize: 11.5,
      color: t.txtDim,
      marginTop: 1,
    },
    title: {
      fontFamily: "'Space Grotesk', sans-serif",
      fontSize: 26,
      fontWeight: 700,
      color: t.txt,
      textAlign: "center",
      marginBottom: 6,
      letterSpacing: "-0.02em",
    },
    subtitle: {
      color: t.txtSec,
      fontSize: 14.5,
      marginBottom: 20,
      textAlign: "center",
      lineHeight: 1.5,
    },
    tabs: {
      display: "flex",
      background: isLight ? "#F1F1F3" : t.surface,
      border: `1px solid ${t.border}`,
      borderRadius: 10,
      padding: 4,
      marginBottom: 22,
      gap: 4,
    },
    tabActive: {
      flex: 1,
      textAlign: "center",
      padding: "9px 0",
      borderRadius: 7,
      background: t.card,
      border: `1px solid ${t.border}`,
      fontSize: 13.5,
      fontWeight: 600,
      color: t.txt,
      boxShadow: isLight ? "0 1px 2px rgba(16,24,40,0.05)" : "none",
    },
    tab: {
      flex: 1,
      textAlign: "center",
      padding: "9px 0",
      borderRadius: 7,
      fontSize: 13.5,
      fontWeight: 500,
      color: t.txtSec,
      textDecoration: "none",
    },
    pendingIcon: {
      textAlign: "center",
      marginBottom: 14,
    },
    pendingInfo: {
      background: isLight ? "#FAFAFA" : "#0F1420",
      border: `1px solid ${t.border}`,
      borderRadius: 12,
      padding: "16px 18px",
      marginTop: 16,
      display: "flex",
      flexDirection: "column",
      gap: 12,
    },
    pendingStep: {
      display: "flex",
      alignItems: "center",
      gap: 10,
      fontSize: 14,
      color: t.txtSec,
    },
    stepNum: {
      display: "inline-flex",
      alignItems: "center",
      justifyContent: "center",
      width: 22,
      height: 22,
      borderRadius: "50%",
      background: "rgba(62,207,142,0.15)",
      color: "#3ECF8E",
      fontSize: 12,
      fontWeight: 700,
      flexShrink: 0,
    },
    error: {
      background: isLight ? "#FEF2F2" : "rgba(239,68,68,0.1)",
      border: `1px solid ${isLight ? "#FECACA" : "rgba(239,68,68,0.3)"}`,
      color: isLight ? "#B91C1C" : "#FCA5A5",
      padding: "10px 14px",
      borderRadius: 10,
      fontSize: 13.5,
      marginBottom: 18,
    },
    form: {
      display: "flex",
      flexDirection: "column",
      gap: 15,
    },
    field: {
      display: "flex",
      flexDirection: "column",
      gap: 7,
    },
    label: {
      fontSize: 13.5,
      fontWeight: 600,
      color: t.txt,
    },
    input: {
      background: isLight ? "#FFFFFF" : "#0F1420",
      border: `1px solid ${isLight ? "#D8DAE0" : t.border}`,
      borderRadius: 10,
      padding: "13px 14px",
      fontSize: 15,
      color: t.txt,
      outline: "none",
      transition: "border-color 0.2s",
      width: "100%",
      boxSizing: "border-box",
    },
    button: {
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      gap: 8,
      background: t.accent,
      color: t.accentInk, // ink label = 6.1:1 (white failed AA)
      border: "none",
      borderRadius: 10,
      padding: "14px 20px",
      fontSize: 15.5,
      fontWeight: 700,
      cursor: "pointer",
      marginTop: 4,
      textDecoration: "none",
      transition: "opacity 0.2s",
      width: "100%",
      boxSizing: "border-box",
    },
    footer: {
      textAlign: "center",
      color: t.txtSec,
      fontSize: 14,
      marginTop: 20,
    },
    link: {
      color: t.accentLink,
      textDecoration: "none",
      fontWeight: 600,
    },
    typeGrid: {
      display: "grid",
      gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
      gap: 8,
    },
    typeCard: {
      display: "flex",
      flexDirection: "column",
      gap: 3,
      minHeight: 64,
      padding: "10px 12px",
      borderRadius: 10,
      border: `1px solid ${isLight ? "#D8DAE0" : t.border}`,
      background: isLight ? "#FFFFFF" : "#0F1420",
      color: t.txt,
      cursor: "pointer",
    },
    typeCardOn: {
      border: `2px solid ${t.accent}`,
      padding: "9px 11px",
      background: isLight ? "#FFF4EE" : "rgba(255,107,43,0.10)",
    },
    srOnly: {
      position: "absolute",
      width: 1,
      height: 1,
      overflow: "hidden",
      clip: "rect(0 0 0 0)",
      whiteSpace: "nowrap",
    },
  };
};
