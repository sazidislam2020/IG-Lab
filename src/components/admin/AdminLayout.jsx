import { useEffect, useState } from "react";
import { NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../../contexts/AuthContext";
import { useTheme } from "../../contexts/ThemeContext";
import { supabase } from "../../lib/supabase";
import Icon from "../Icon";
import "./admin.css";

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
      { to: "/admin/audit-log", label: "Audit log", icon: "list", superOnly: true },
    ],
  },
  {
    heading: "Platform",
    items: [
      { to: "/admin/designs", label: "Certificates", icon: "palette" },
      { to: "/admin/site-settings", label: "Site settings", icon: "settings" },
      { to: "/learn", label: "Learning engine", icon: "bolt" },
    ],
  },
];

// Teachers get the same shell with only the pages they can use.
const TEACHER_NAV = [
  {
    items: [{ to: "/teacher", label: "Overview", icon: "grid", end: true }],
  },
  {
    heading: "Teaching",
    items: [
      { to: "/teacher/students", label: "Students", icon: "users" },
      { to: "/teacher/review", label: "Submissions", icon: "inbox", countKey: "review" },
      { to: "/classes", label: "Live classes", icon: "video" },
    ],
  },
  {
    heading: "Learning",
    items: [
      { to: "/courses", label: "Course catalog", icon: "book" },
      { to: "/learn", label: "Learning engine", icon: "bolt" },
    ],
  },
];

function pageTitle(pathname, nav) {
  for (const list of [nav, NAV, TEACHER_NAV]) {
    for (const group of list) {
      for (const item of group.items) {
        if (item.end ? pathname === item.to : pathname.startsWith(item.to)) return item.label;
      }
    }
  }
  return "Overview";
}

export default function AdminLayout() {
  const { user, profile, isAdmin, isSuperAdmin, signOut } = useAuth();
  const nav = isAdmin ? NAV : TEACHER_NAV;
  const home = isAdmin ? "/admin" : "/teacher";
  const { isDark, toggleTheme } = useTheme();
  const location = useLocation();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [counts, setCounts] = useState({ pending: 0, review: 0 });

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

  // Sidebar badge counts: sign-ups waiting (super admins) and auto-failed
  // submissions waiting for a teacher's look (RLS limits teachers to their
  // own students).
  useEffect(() => {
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
  }, [isSuperAdmin, location.pathname]);

  const email = profile?.email || user?.email || "";
  const name = profile?.full_name?.trim() || email.split("@")[0] || "Admin";
  const initial = name.charAt(0).toUpperCase();
  const roleLabel = isSuperAdmin ? "Super admin" : isAdmin ? "Admin" : "Teacher";

  async function handleSignOut() {
    await signOut();
    navigate("/login");
  }

  return (
    <div className={`adm-shell${open ? " adm-shell-open" : ""}`}>
      <aside className="adm-sidebar" aria-label="Main navigation">
        <NavLink to={home} className="adm-brand">
          <span className="adm-brand-mark" aria-hidden="true" />
          IGNITE LAB
          <span className="adm-brand-role">{roleLabel}</span>
        </NavLink>

        <nav className="adm-nav">
          {nav.map((group, i) => {
            const items = group.items.filter((it) => !it.superOnly || isSuperAdmin);
            if (items.length === 0) return null;
            return (
              <div className="adm-nav-group" key={group.heading || i}>
                {group.heading && <div className="adm-nav-heading">{group.heading}</div>}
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
                      {it.label}
                      {count > 0 && (
                        <span className="adm-nav-count" aria-label={`${count} waiting`}>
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
              aria-label="Sign out"
              title="Sign out"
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
            aria-label="Open navigation"
            aria-expanded={open}
          >
            <Icon name="menu" size={18} />
          </button>
          <span className="adm-topbar-title">{pageTitle(location.pathname, nav)}</span>
          <div className="adm-topbar-actions">
            <a href="/" target="_blank" rel="noopener noreferrer" className="adm-btn adm-btn-ghost">
              View site
            </a>
            <button
              type="button"
              className="adm-btn adm-btn-ghost adm-btn-icon"
              onClick={toggleTheme}
              aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
              title={isDark ? "Light mode" : "Dark mode"}
            >
              <Icon name={isDark ? "sun" : "moon"} size={16} />
            </button>
          </div>
        </header>

        <div className="adm-content">
          <Outlet />
        </div>
      </div>
    </div>
  );
}
