import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";
import { useTheme } from "../contexts/ThemeContext";
import { supabase } from "../lib/supabase";
import LogoMark from "../components/brand/LogoMark";
import ContactButtons from "../components/ContactButtons";
import LanguageSwitch from "../i18n/LanguageSwitch";
import { useLang } from "../i18n/LanguageContext";

export default function Login() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [resetSent, setResetSent] = useState(false);
  const [resetBusy, setResetBusy] = useState(false);
  const { signIn } = useAuth();
  const { colors: th } = useTheme();
  const { t } = useLang();
  const styles = makeStyles(th);
  const navigate = useNavigate();
  const [params] = useSearchParams();
  // Only same-site paths, so a link can't send people elsewhere after sign-in.
  const next = params.get("next");
  const safeNext = next && next.startsWith("/") && !next.startsWith("//") ? next : null;

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      await signIn(email, password);
      navigate(safeNext || "/dashboard");
    } catch (err) {
      const msg = err.message || "";
      setError(/confirm/i.test(msg) ? t("auth.not_confirmed") : /invalid/i.test(msg) ? t("auth.login_failed") : msg || t("auth.login_failed"));
    } finally {
      setLoading(false);
    }
  }

  async function handleForgotPassword() {
    setError("");
    setResetSent(false);
    if (!email || !email.includes("@")) {
      setError(t("auth.reset_need_email"));
      return;
    }
    setResetBusy(true);
    // Sends a secure reset link — the user sets their own new password.
    const { error: resetErr } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/reset-password`,
    });
    setResetBusy(false);
    if (resetErr) {
      setError(resetErr.message || t("auth.reset_failed"));
    } else {
      setResetSent(true);
    }
  }

  return (
    <div style={styles.page}>
      <div style={styles.card}>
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

        <h1 style={styles.title}>{t("auth.login_title")}</h1>
        <p style={styles.subtitle}>{t("auth.login_sub")}</p>

        {/* Ostad-style segmented Login / Sign up switcher */}
        <div style={styles.tabs} role="tablist" aria-label={t("auth.tab_login")}>
          <span style={styles.tabActive} role="tab" aria-selected="true">{t("auth.tab_login")}</span>
          <Link to="/signup" style={styles.tab} role="tab" aria-selected="false">{t("auth.tab_new")}</Link>
        </div>

        {error && <div style={styles.error} role="alert">{error}</div>}

        <form onSubmit={handleSubmit} style={styles.form}>
          <div style={styles.field}>
            <label htmlFor="login-email" style={styles.label}>{t("auth.email")}</label>
            <input
              id="login-email"
              name="email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              style={styles.input}
              placeholder="you@example.com"
            />
          </div>

          <div style={styles.field}>
            <div style={styles.labelRow}>
              <label htmlFor="login-password" style={styles.label}>{t("auth.password")}</label>
              <button
                type="button"
                onClick={handleForgotPassword}
                disabled={resetBusy}
                style={styles.forgotBtn}
              >
                {resetBusy ? t("auth.sending") : t("auth.forgot")}
              </button>
            </div>
            <input
              id="login-password"
              name="password"
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              style={styles.input}
              placeholder="••••••••"
            />
            {resetSent && (
              <div style={styles.resetSent} role="status">
                {t("auth.reset_sent", { email })}
              </div>
            )}
          </div>

          <button
            type="submit"
            disabled={loading}
            style={{
              ...styles.button,
              opacity: loading ? 0.6 : 1,
            }}
          >
            {loading ? t("auth.signing_in") : t("auth.log_in")}
            {!loading && (
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12h14"/><path d="m12 5 7 7-7 7"/></svg>
            )}
          </button>
        </form>

        <p style={styles.footer}>
          {t("auth.no_account")}{" "}
          <Link to="/signup" style={styles.link}>
            {t("auth.sign_up_free")}
          </Link>
        </p>

        <div style={{ ...styles.help, color: th.txt }}>
          <p style={{ margin: "0 0 10px" }}>{t("auth.trouble")}</p>
          <ContactButtons topic="general" />
        </div>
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
      marginBottom: 28,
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
      marginBottom: 24,
      textAlign: "center",
    },
    tabs: {
      display: "flex",
      background: isLight ? "#F1F1F3" : t.surface,
      border: `1px solid ${t.border}`,
      borderRadius: 10,
      padding: 4,
      marginBottom: 24,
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
      gap: 16,
    },
    field: {
      display: "flex",
      flexDirection: "column",
      gap: 7,
    },
    labelRow: {
      display: "flex",
      alignItems: "center",
      justifyContent: "space-between",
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
      color: t.accentInk, // ink label = 6.1:1 (white was 2.84:1 — fails AA)
      border: "none",
      borderRadius: 10,
      padding: "14px 20px",
      fontSize: 15.5,
      fontWeight: 700,
      cursor: "pointer",
      marginTop: 6,
      transition: "opacity 0.2s",
      width: "100%",
    },
    help: {
      textAlign: "center",
      color: t.txtDim,
      fontSize: 12.5,
      marginTop: 16,
      lineHeight: 1.5,
    },
    footer: {
      textAlign: "center",
      color: t.txtSec,
      fontSize: 14,
      marginTop: 22,
    },
    forgotBtn: {
      background: "none",
      border: "none",
      color: t.accentLink,
      fontSize: 12.5,
      fontWeight: 600,
      cursor: "pointer",
      padding: "4px 0",
    },
    resetSent: {
      background: isLight ? "#ECFDF5" : "rgba(62,207,142,0.1)",
      border: `1px solid ${isLight ? "#A7F3D0" : "rgba(62,207,142,0.3)"}`,
      color: isLight ? "#047857" : "#6EE7B7",
      padding: "10px 14px",
      borderRadius: 10,
      fontSize: 13,
      lineHeight: 1.5,
      marginTop: 8,
    },
    link: {
      color: t.accentLink,
      textDecoration: "none",
      fontWeight: 500,
    },
  };
};
