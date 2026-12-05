import { useEffect, useState } from "react";
import { NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../../contexts/AuthContext";
import { useTheme } from "../../contexts/ThemeContext";
import { supabase } from "../../lib/supabase";
import Icon from "../Icon";
import SearchModal from "../SearchModal";
import "./admin.css";
import LogoMark from "../brand/LogoMark";
import { useLang } from "../../i18n/LanguageContext";
import LanguageSwitch from "../../i18n/LanguageSwitch";

// Sidebar sections. `superOnly` items mirror the super_admin route guards in
// App.jsx, so a plain admin never sees a link that would bounce them.
const NAV = [
  {
    items: [{ to: "/admin", label: "Overview", icon: "grid", end: true }],
  },
  {
    heading: "People",
    items: [
      { to: "/admin/users", label: "Users", icon: "users", superOnly: true },
      { to: "/admin/approvals", label: "Approvals", icon: "userCheck", superOnly: true, countKey: "pending" },
      { to: "/admin/payments", label: "Payments", icon: "wallet", countKey: "payments" },
      { to: "/admin/subscriptions", label: "Subscriptions", icon: "award", superOnly: true },
      { to: "/admin/schools", label: "Schools", icon: "userCheck" },
      { to: "/admin/partners", label: "Partners", icon: "users" },
    ],
  },
  {
    heading: "Teaching",
    items: [
      { to: "/admin/courses", label: "Courses", icon: "book" },
      { to: "/teacher/review", label: "Submissions", icon: "inbox", countKey: "review" },
      { to: "/classes", label: "Live classes", icon: "video" },
    ],
  },
  {
    heading: "Insights",
    items: [
      { to: "/admin/analytics", label: "Analytics", icon: "chart" },
      { to: "/admin/growth", label: "Growth", icon: "chart" },
      { to: "/admin/audit-log", label: "Audit log", icon: "list", superOnly: true },
    ],
  },
  {
    heading: "Platform",
    items: [
      { to: "/admin/emails", label: "Emails", icon: "mail", superOnly: true },
      { to: "/admin/designs", label: "Certificates", icon: "palette" },
      { to: "/admin/site-settings", label: "Site settings", icon: "settings" },
      { to: "/learn", label: "Learning engine", icon: "bolt" },
      { to: "/simulation", label: "Robot lab", icon: "play" },
    ],
  },
];

// Teachers get the same shell with only the pages they can use.
// Non-admin menus use `k` / `hk` (string keys in i18n/strings/app.js) so they
// show in Bangla too; the admin menu above stays in English.
const TEACHER_NAV = [
  {
    items: [{ to: "/teacher", k: "nav_overview", icon: "grid", end: true }],
  },
  {
    hk: "nav_teaching",
    items: [
      { to: "/teacher/students", k: "nav_students", icon: "users" },
      { to: "/teacher/review", k: "nav_submissions", icon: "inbox", countKey: "review" },
      { to: "/classes", k: "nav_live_classes", icon: "video" },
      { to: "/school", k: "nav_school_seats", icon: "userCheck" },
    ],
  },
  {
    hk: "nav_learning",
    items: [
      { to: "/courses", k: "nav_course_catalog", icon: "book" },
      { to: "/learn", k: "nav_learning_engine", icon: "bolt" },
      { to: "/simulation", k: "nav_robot_lab", icon: "play" },
    ],
  },
];

// Students: learning first, then practice tools, then people.
const STUDENT_NAV = [
  {
    items: [{ to: "/dashboard", k: "nav_home", icon: "home", end: true }],
  },
  {
    hk: "nav_learn",
    items: [
      { to: "/courses", k: "nav_courses", icon: "book" },
      { to: "/classes", k: "nav_live_classes", icon: "video" },
      { to: "/learn", k: "nav_learning_engine", icon: "bolt" },
    ],
  },
  {
    hk: "nav_practice",
    items: [
      { to: "/sandbox", k: "nav_code_sandbox", icon: "code" },
      { to: "/projects", k: "nav_projects", icon: "folder" },
      { to: "/simulation", k: "nav_robot_lab", icon: "play" },
    ],
  },
  {
    hk: "nav_you",
    items: [
      { to: "/leaderboard", k: "nav_leaderboard", icon: "award" },
      { to: "/profile", k: "nav_profile", icon: "user" },
      { to: "/my-plan", k: "nav_my_plan", icon: "wallet" },
    ],
  },
];

// Parents (account_type 'parent', role student): a short menu.
const PARENT_NAV = [
  {
    items: [
      { to: "/parent", k: "nav_my_children", icon: "users", end: true },
      { to: "/pricing", k: "nav_pricing", icon: "award" },
      { to: "/profile", k: "nav_profile", icon: "user" },
      { to: "/my-plan", k: "nav_my_plan", icon: "wallet" },
    ],
  },
];

// Pages every role can open inside this shell, for the top bar title.
const SHARED_TITLES = [
  { to: "/dashboard", k: "nav_home" },
  { to: "/parent", k: "nav_my_children" },
  { to: "/leaderboard", k: "nav_leaderboard" },
  { to: "/profile", k: "nav_profile" },
  { to: "/courses", k: "nav_courses" },
  { to: "/classes", k: "nav_live_classes" },
  { to: "/projects", k: "nav_projects" },
  { to: "/payment", k: "nav_payments" },
  { to: "/my-plan", k: "nav_my_plan" },
  { to: "/checkout", k: "nav_checkout" },
  { to: "/school", k: "nav_school_seats" },
];

const itemLabel = (it, t) => (it.k ? t(`app.${it.k}`) : it.label);

function pageTitle(pathname, nav, t) {
  for (const list of [nav, NAV, TEACHER_NAV, [{ items: SHARED_TITLES }]]) {
    for (const group of list) {
      for (const item of group.items) {
        if (item.end ? pathname === item.to : pathname.startsWith(item.to)) return itemLabel(item, t);
      }
    }
  }
  return nav === NAV ? "Overview" : t("app.nav_home");
}

export default function AdminLayout() {
  const { user, profile, isAdmin, isSuperAdmin, isTeacher, isParent, signOut } = useAuth();
  const { t } = useLang();
  const isStaff = isAdmin || isTeacher;
  const parentView = !isStaff && isParent;
  const nav = isAdmin ? NAV : isTeacher ? TEACHER_NAV : parentView ? PARENT_NAV : STUDENT_NAV;
  const home = isAdmin ? "/admin" : isTeacher ? "/teacher" : parentView ? "/parent" : "/dashboard";
  const { isDark, toggleTheme } = useTheme();
  const location = useLocation();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [counts, setCounts] = useState({ pending: 0, review: 0, payments: 0 });
  const [searchOpen, setSearchOpen] = useState(false);

  // Ctrl/Cmd+K opens search; Escape closes it.
  useEffect(() => {
    const onKey = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSearchOpen(true);
      } else if (e.key === "Escape") {
        setSearchOpen(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // Close the mobile drawer whenever the route changes.
  useEffect(() => {
    setOpen(false);
  }, [location.pathname]);

  // Close the drawer with Escape.
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  // Sidebar badge counts: sign-ups waiting (super admins), payments to
  // confirm (admins) and auto-failed
  // submissions waiting for a teacher's look (RLS limits teachers to their
  // own students).
  useEffect(() => {
    if (!isStaff) return undefined;
    let cancelled = false;
    const load = () => {
      if (isSuperAdmin) {
        supabase
          .from("profiles")
          .select("id", { count: "exact", head: true })
          .eq("status", "pending")
          .then(({ count }) => {
            if (!cancelled) setCounts((c) => ({ ...c, pending: count || 0 }));
          });
      }
      if (isAdmin) {
        supabase
          .from("payment_requests")
          .select("id", { count: "exact", head: true })
          .eq("status", "pending")
          .then(({ count }) => {
            if (!cancelled) setCounts((c) => ({ ...c, payments: count || 0 }));
          });
      }
      supabase
        .from("submissions")
        .select("id", { count: "exact", head: true })
        .eq("passed", false)
        .eq("graded_by", "auto")
        .then(({ count }) => {
          if (!cancelled) setCounts((c) => ({ ...c, review: count || 0 }));
        });
    };
    load();
    // Pages that approve or decline people fire this so the badge stays current.
    window.addEventListener("admin:counts-changed", load);
    return () => {
      cancelled = true;
      window.removeEventListener("admin:counts-changed", load);
    };
  }, [isStaff, isAdmin, isSuperAdmin, location.pathname]);

  const email = profile?.email || user?.email || "";
  const name = profile?.full_name?.trim() || email.split("@")[0] || "?";
  const initial = name.charAt(0).toUpperCase();
  const roleLabel = t(
    isSuperAdmin ? "app.role_super_admin" : isAdmin ? "app.role_admin" : isTeacher ? "app.role_teacher" : parentView ? "app.role_parent" : "app.role_student"
  );

  async function handleSignOut() {
    await signOut();
    navigate("/login");
  }

  return (
    <div className={`adm-shell${open ? " adm-shell-open" : ""}${isStaff ? "" : " adm-shell-student"}`}>
      <aside className="adm-sidebar" aria-label={t("app.nav_main")}>
        <NavLink to={home} className="adm-brand">
          <LogoMark size={26} className="adm-brand-mark" />
          IGNITE LAB
          <span className="adm-brand-role">{roleLabel}</span>
        </NavLink>

        <nav className="adm-nav">
          {nav.map((group, i) => {
            const items = group.items.filter((it) => !it.superOnly || isSuperAdmin);
            if (items.length === 0) return null;
            return (
              <div className="adm-nav-group" key={group.heading || group.hk || i}>
                {(group.heading || group.hk) && (
                  <div className="adm-nav-heading">{group.hk ? t(`app.${group.hk}`) : group.heading}</div>
                )}
                {items.map((it) => {
                  const count = it.countKey ? counts[it.countKey] : 0;
                  return (
                    <NavLink
                      key={it.to}
                      to={it.to}
                      end={it.end}
                      className={({ isActive }) =>
                        `adm-nav-link${isActive ? " adm-nav-link-active" : ""}`
                      }
                    >
                      <Icon name={it.icon} size={17} strokeWidth={1.9} />
                      {itemLabel(it, t)}
                      {count > 0 && (
                        <span className="adm-nav-count" aria-label={t("app.waiting_count", { n: count })}>
                          {count}
                        </span>
                      )}
                    </NavLink>
                  );
                })}
              </div>
            );
          })}
        </nav>

        <div className="adm-sidebar-foot">
          <div className="adm-account">
            <span className="adm-avatar" aria-hidden="true">{initial}</span>
            <div className="adm-account-text">
              <div className="adm-account-name">{name}</div>
              <div className="adm-account-email">{email}</div>
            </div>
            <button
              type="button"
              className="adm-btn adm-btn-ghost adm-btn-icon"
              onClick={handleSignOut}
              aria-label={t("common.sign_out")}
              title={t("common.sign_out")}
            >
              <Icon name="logout" size={16} />
            </button>
          </div>
        </div>
      </aside>

      <div className="adm-scrim" onClick={() => setOpen(false)} aria-hidden="true" />

      <div className="adm-main">
        <header className="adm-topbar">
          <button
            type="button"
            className="adm-btn adm-btn-ghost adm-btn-icon adm-menu-btn"
            onClick={() => setOpen(true)}
            aria-label={t("app.open_nav")}
            aria-expanded={open}
          >
            <Icon name="menu" size={18} />
          </button>
          <span className="adm-topbar-title">{pageTitle(location.pathname, nav, t)}</span>
          <div className="adm-topbar-actions">
            <button
              type="button"
              className="adm-btn adm-btn-ghost adm-search-btn"
              onClick={() => setSearchOpen(true)}
              aria-label={t("app.search")}
              title={t("app.search_title")}
            >
              <Icon name="search" size={16} />
              <span className="adm-search-btn-label">{t("app.search")}</span>
              <kbd className="adm-kbd">Ctrl K</kbd>
            </button>
            {isStaff && (
              <a href="/" target="_blank" rel="noopener noreferrer" className="adm-btn adm-btn-ghost">
                {t("app.view_site")}
              </a>
            )}
            <button
              type="button"
              className="adm-btn adm-btn-ghost adm-btn-icon"
              onClick={toggleTheme}
              aria-label={isDark ? t("app.to_light") : t("app.to_dark")}
              title={isDark ? t("app.light_mode") : t("app.dark_mode")}
            >
              <Icon name={isDark ? "sun" : "moon"} size={16} />
            </button>
            <LanguageSwitch compact />
          </div>
        </header>

        <div className="adm-content">
          <Outlet />
        </div>
        <SearchModal isOpen={searchOpen} onClose={() => setSearchOpen(false)} />
      </div>
    </div>
  );
}
