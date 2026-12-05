import { Navigate } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";
import { useTheme } from "../contexts/ThemeContext";
import ContactButtons from "./ContactButtons";
import { useLang } from "../i18n/LanguageContext";
import LanguageSwitch from "../i18n/LanguageSwitch";
import LogoLoader from "./brand/LogoLoader";

export default function ProtectedRoute({ children, requiredRole }) {
  const { user, profile, loading, signOut } = useAuth();
  const { colors: t } = useTheme();
  const { t: tr } = useLang();
  const styles = makeStyles(t);

  if (loading) {
    return (
      <LogoLoader />
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  // Accounts are approved on sign-up now (migration 0030). An old profile
  // can still say "pending": signing in again normally clears it.
  if (profile && (profile.status === "pending" || profile.status === "rejected")) {
    const rejected = profile.status === "rejected";
    return (
      <div style={styles.pending}>
        <div style={styles.pendingIcon} aria-hidden="true">
          {rejected ? (
            <svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="#F87171" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="12" cy="12" r="9" />
              <path d="M15 9l-6 6M9 9l6 6" />
            </svg>
          ) : (
            <svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="#FACC15" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="12" cy="12" r="9" />
              <path d="M12 7v5l3 2" />
            </svg>
          )}
        </div>
        <h2 style={{ marginBottom: 12 }}>{tr(rejected ? "app.rejected_title" : "app.pending_title")}</h2>
        <p style={{ color: t.txtSec, maxWidth: 400, lineHeight: 1.6, marginBottom: 24 }}>
          {tr(rejected ? "app.rejected_text" : "app.pending_text")}
        </p>
        <div style={{ width: "100%", maxWidth: 340, marginBottom: 24, display: "flex", justifyContent: "center" }}>
          <ContactButtons topic="general" />
        </div>
        <button
          type="button"
          onClick={async () => { await signOut(); window.location.href = "/login"; }}
          style={styles.signOutBtn}
        >
          {tr("common.sign_out")}
        </button>
        <div style={{ marginTop: 16 }}>
          <LanguageSwitch />
        </div>
      </div>
    );
  }

  if (requiredRole && profile?.role !== requiredRole) {
    // Allow super_admin to access admin routes
    if (requiredRole === "admin" && profile?.role === "super_admin") {
      return children;
    }
    // Allow admin & super_admin to access teacher routes
    if (requiredRole === "teacher" && (profile?.role === "admin" || profile?.role === "super_admin")) {
      return children;
    }
    return <Navigate to="/dashboard" replace />;
  }

  return children;
}

const makeStyles = (t) => ({
  pending: {
    minHeight: "100vh",
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    justifyContent: "center",
    background: t.bg,
    color: t.txt,
    fontFamily: "Inter, 'Hind Siliguri', system-ui, sans-serif",
    textAlign: "center",
    padding: 24,
  },
  pendingIcon: {
    fontSize: 48,
    marginBottom: 16,
  },
  signOutBtn: {
    background: "transparent",
    border: `1px solid ${t.border}`,
    color: t.txtSec,
    padding: "10px 20px",
    minHeight: 44,
    borderRadius: 6,
    fontSize: 13,
    cursor: "pointer",
  },
});
