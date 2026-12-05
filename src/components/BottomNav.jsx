import { useNavigate, useLocation } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";
import { useTheme } from "../contexts/ThemeContext";
import Icon from "./Icon";

export default function BottomNav() {
  const navigate = useNavigate();
  const location = useLocation();
  const { isTeacher, isAdmin, isSuperAdmin } = useAuth();
  const { colors: t } = useTheme();
  const styles = makeStyles(t);

  // Don't show on landing, login, signup, password-reset pages
  // The robot lab is a full-screen tool with its own Back link and a panel
  // at the bottom of the screen on phones.
  const hideOn = ["/", "/login", "/signup", "/reset-password", "/simulation", "/pricing", "/pricing/build"];
  if (hideOn.includes(location.pathname)) return null;
  // The admin area has its own navigation (sidebar / mobile drawer).
  if (location.pathname === "/admin" || location.pathname.startsWith("/admin/")) return null;
  if (location.pathname === "/teacher" || location.pathname.startsWith("/teacher/")) return null;
  // Staff use the sidebar shell's menu on the shared pages too; students keep
  // this bar everywhere so phone navigation stays the same across the app.
  const SHELL = ["/dashboard", "/courses", "/leaderboard", "/profile", "/payment", "/my-plan", "/checkout", "/school"];
  const SHELL_EXACT = ["/classes", "/projects"]; // their sub-pages are full screen
  const inShell =
    SHELL_EXACT.includes(location.pathname) ||
    SHELL.some((p) => location.pathname === p || location.pathname.startsWith(p + "/"));
  if (inShell && (isTeacher || isAdmin || isSuperAdmin)) return null;

  // Hide on PC (wider than 768px) — use CSS media query
  const isMobile = window.innerWidth <= 768;
  if (!isMobile) return null;

  // Role nav items — SVG icons (no emoji chrome; renders identically on every OS)
  const studentItems = [
    { icon: "home", label: "Home", path: "/dashboard" },
    { icon: "book", label: "Courses", path: "/courses" },
    { icon: "bolt", label: "Learn", path: "/learn" },
    { icon: "code", label: "Code", path: "/sandbox" },
    { icon: "video", label: "Live", path: "/classes" },
    { icon: "user", label: "Profile", path: "/profile" },
  ];

  const teacherItems = [
    { icon: "home", label: "Home", path: "/dashboard" },
    { icon: "users", label: "Students", path: "/teacher" },
    { icon: "bolt", label: "Learn", path: "/learn" },
    { icon: "video", label: "Live", path: "/classes" },
    { icon: "check", label: "Review", path: "/teacher/review" },
    { icon: "user", label: "Profile", path: "/profile" },
  ];

  const adminItems = [
    { icon: "home", label: "Home", path: "/dashboard" },
    // Approvals is super-admin only (route guard + RLS); plain admins get Courses.
    isSuperAdmin
      ? { icon: "shield", label: "Approve", path: "/admin/approvals" }
      : { icon: "book", label: "Courses", path: "/admin/courses" },
    { icon: "bolt", label: "Learn", path: "/learn" },
    { icon: "settings", label: "Settings", path: "/admin/site-settings" },
    { icon: "user", label: "Profile", path: "/profile" },
  ];

  // Role-aware: admin tools ONLY for explicit admins — if the profile
  // hasn't loaded yet (or the fetch failed), default to the student nav
  // instead of leaking admin buttons to everyone.
  const items = isAdmin || isSuperAdmin ? adminItems : isTeacher ? teacherItems : studentItems;

  return (
    <nav style={styles.nav}>
      {items.map((item) => {
        const isActive = location.pathname === item.path || 
          (item.path !== "/dashboard" && location.pathname.startsWith(item.path));
        return (
          <button
            key={item.path}
            onClick={() => navigate(item.path)}
            aria-label={item.label}
            aria-current={isActive ? "page" : undefined}
            style={{
              ...styles.item,
              color: isActive ? t.accentLink : t.txtDim,
            }}
          >
            <span style={{
              ...styles.icon,
              background: isActive ? "rgba(255,107,43,0.12)" : "transparent",
            }}>
              <Icon name={item.icon} size={19} strokeWidth={isActive ? 2.2 : 1.8} />
            </span>
            <span style={styles.label}>{item.label}</span>
          </button>
        );
      })}
    </nav>
  );
}

const makeStyles = (t) => {
  const isLight = t.bg === "#FAFAFA";
  return {
    nav: {
      position: "fixed",
      bottom: 0,
      left: 0,
      right: 0,
      height: 64,
      // Ostad-style: solid white bar floating above content (light theme)
      background: isLight ? "#FFFFFF" : t.bg,
      backdropFilter: "blur(20px)",
      WebkitBackdropFilter: "blur(20px)",
      borderTop: `1px solid ${t.border}`,
      boxShadow: isLight ? "0 -4px 20px rgba(16,24,40,0.06)" : "none",
      display: "flex",
      alignItems: "center",
      justifyContent: "space-around",
      padding: "0 8px",
      zIndex: 1000,
    },
    item: {
      display: "flex",
      flexDirection: "column",
      alignItems: "center",
      gap: 3,
      background: "none",
      border: "none",
      cursor: "pointer",
      padding: "4px 10px",
      transition: "color 0.2s",
    },
    icon: {
      width: 38,
      height: 32,
      borderRadius: 10,
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      transition: "background 0.2s",
    },
    label: {
      fontSize: 10,
      fontWeight: 600,
      letterSpacing: "0.02em",
    },
  };
};
