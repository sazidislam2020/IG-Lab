import { useCallback, useEffect, useState } from "react";
import { useAuth } from "../../contexts/AuthContext";
import { supabase } from "../../lib/supabase";
import { PageHeader, Panel, Button, Badge, EmptyState, Skeleton } from "../../components/admin/ui";
import "./AdminOverview.css";

const DAYS = 14;
const DAY_MS = 24 * 60 * 60 * 1000;

function startOfDay(d) {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
}

function timeAgo(iso) {
  const diff = Date.now() - new Date(iso).getTime();
  const m = Math.round(diff / 60000);
  if (m < 1) return "just now";
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} h ago`;
  const d = Math.round(h / 24);
  if (d < 30) return `${d} d ago`;
  return new Date(iso).toLocaleDateString();
}

function displayName(p) {
  if (!p) return "Unknown user";
  return p.full_name?.trim() || p.email?.split("@")[0] || "Unknown user";
}

const taka = new Intl.NumberFormat("en-BD", { maximumFractionDigits: 0 });

// Bucket ISO timestamps into the last DAYS calendar days (oldest first).
function bucketByDay(rows) {
  const today = startOfDay(new Date()).getTime();
  const buckets = Array.from({ length: DAYS }, (_, i) => ({
    date: new Date(today - (DAYS - 1 - i) * DAY_MS),
    signups: 0,
    submissions: 0,
  }));
  for (const { kind, at } of rows) {
    const idx = DAYS - 1 - Math.floor((today - startOfDay(at).getTime()) / DAY_MS);
    if (idx >= 0 && idx < DAYS) buckets[idx][kind] += 1;
  }
  return buckets;
}

async function loadOverview(isSuperAdmin) {
  const since = new Date(startOfDay(new Date()).getTime() - (DAYS - 1) * DAY_MS).toISOString();
  const nextWeek = new Date(Date.now() + 7 * DAY_MS).toISOString();
  const now = new Date().toISOString();

  const count = (q) => q.then(({ count: c, error }) => (error ? null : c || 0));

  const [
    pending,
    needsReview,
    upcomingClasses,
    students,
    teachers,
    courses,
    paidSubs,
    payments,
    teacherRows,
    assignedRows,
    recentSignupRows,
    recentSubRows,
    signups14,
    subs14,
  ] = await Promise.all([
    isSuperAdmin
      ? count(supabase.from("profiles").select("id", { count: "exact", head: true }).eq("status", "pending"))
      : Promise.resolve(null),
    count(
      supabase
        .from("submissions")
        .select("id", { count: "exact", head: true })
        .eq("passed", false)
        .eq("graded_by", "auto")
    ),
    count(
      supabase
        .from("live_classes")
        .select("id", { count: "exact", head: true })
        .eq("status", "scheduled")
        .gte("scheduled_at", now)
        .lte("scheduled_at", nextWeek)
    ),
    count(
      supabase
        .from("profiles")
        .select("id", { count: "exact", head: true })
        .eq("role", "student")
        .eq("status", "approved")
    ),
    count(
      supabase
        .from("profiles")
        .select("id", { count: "exact", head: true })
        .eq("role", "teacher")
        .eq("status", "approved")
    ),
    count(supabase.from("courses").select("id", { count: "exact", head: true })),
    count(
      supabase
        .from("memberships")
        .select("id", { count: "exact", head: true })
        .eq("status", "active")
        .in("source", ["payment", "legacy", "coupon"])
        .gt("ends_at", new Date().toISOString())
    ),
    // Taka only: USD payments are shown under Subscriptions → Revenue.
    supabase.from("payments").select("amount").eq("status", "completed").eq("currency", "BDT"),
    supabase.from("profiles").select("id").eq("role", "teacher").eq("status", "approved"),
    supabase.from("course_teachers").select("teacher_id"),
    supabase
      .from("profiles")
      .select("id, full_name, email, role, status, created_at")
      .order("created_at", { ascending: false })
      .limit(5),
    supabase
      .from("submissions")
      .select("id, passed, graded_by, created_at, profiles!submissions_user_id_fkey(full_name, email), tasks(title)")
      .order("created_at", { ascending: false })
      .limit(6),
    supabase.from("profiles").select("created_at").gte("created_at", since),
    supabase.from("submissions").select("created_at").gte("created_at", since),
  ]);

  const revenue = payments.error
    ? null
    : (payments.data || []).reduce((sum, p) => sum + (Number(p.amount) || 0), 0);

  let unassignedTeachers = null;
  if (!teacherRows.error && !assignedRows.error) {
    const assigned = new Set((assignedRows.data || []).map((r) => r.teacher_id));
    unassignedTeachers = (teacherRows.data || []).filter((r) => !assigned.has(r.id)).length;
  }

  const activity = bucketByDay([
    ...(signups14.data || []).map((r) => ({ kind: "signups", at: r.created_at })),
    ...(subs14.data || []).map((r) => ({ kind: "submissions", at: r.created_at })),
  ]);

  return {
    queue: { pending, needsReview, unassignedTeachers, upcomingClasses },
    pulse: { students, teachers, courses, paidSubs, revenue },
    activity,
    recentSignups: recentSignupRows.data || [],
    recentSubmissions: recentSubRows.data || [],
  };
}

export default function AdminOverview() {
  const { profile, isSuperAdmin } = useAuth();
  const [data, setData] = useState(null);
  const [error, setError] = useState("");

  const refresh = useCallback(async () => {
    setError("");
    try {
      setData(await loadOverview(isSuperAdmin));
    } catch (e) {
      setError(e.message || "Could not load the overview.");
    }
  }, [isSuperAdmin]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const firstName = profile?.full_name?.trim().split(" ")[0] || profile?.email?.split("@")[0] || "";

  return (
    <>
      <PageHeader
        title={firstName ? `Welcome back, ${firstName}` : "Overview"}
        description="What needs your attention, and how the platform is doing."
        actions={
          <>
            <Button to="/admin/courses">Manage courses</Button>
            <Button variant="primary" to="/classes/create">Schedule a class</Button>
          </>
        }
      />

      {error && (
        <Panel className="ov-error">
          <EmptyState
            title="The overview didn't load"
            action={<Button onClick={refresh}>Try again</Button>}
          >
            {error}
          </EmptyState>
        </Panel>
      )}

      <div className="ov-top">
        <AttentionQueue queue={data?.queue} isSuperAdmin={isSuperAdmin} loading={!data && !error} />
        <Pulse pulse={data?.pulse} loading={!data && !error} />
      </div>

      <div className="ov-grid">
        <Panel title="Last 14 days" className="ov-chart-panel">
          {data ? <ActivityChart days={data.activity} /> : <Skeleton height={180} />}
        </Panel>

        <Panel
          title="Latest submissions"
          action={<Button variant="ghost" to="/teacher/review">Open review</Button>}
          bodyClassName="ov-list-body"
        >
          {!data ? (
            <ListSkeleton />
          ) : data.recentSubmissions.length === 0 ? (
            <EmptyState title="No submissions yet">Students' task attempts will appear here.</EmptyState>
          ) : (
            <ul className="ov-list">
              {data.recentSubmissions.map((s) => (
                <li key={s.id} className="ov-row">
                  <div className="ov-row-main">
                    <div className="ov-row-title">{s.tasks?.title || "Untitled task"}</div>
                    <div className="ov-row-sub">{displayName(s.profiles)}</div>
                  </div>
                  {s.passed ? (
                    <Badge tone="success">Passed</Badge>
                  ) : s.graded_by === "auto" ? (
                    <Badge tone="warn">Needs review</Badge>
                  ) : (
                    <Badge tone="danger">Failed</Badge>
                  )}
                  <span className="ov-row-time">{timeAgo(s.created_at)}</span>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel
          title="Newest accounts"
          action={isSuperAdmin ? <Button variant="ghost" to="/admin/users">All users</Button> : null}
          bodyClassName="ov-list-body"
        >
          {!data ? (
            <ListSkeleton />
          ) : data.recentSignups.length === 0 ? (
            <EmptyState title="No accounts yet" />
          ) : (
            <ul className="ov-list">
              {data.recentSignups.map((p) => (
                <li key={p.id} className="ov-row">
                  <span className="adm-avatar" aria-hidden="true">
                    {displayName(p).charAt(0).toUpperCase()}
                  </span>
                  <div className="ov-row-main">
                    <div className="ov-row-title">{displayName(p)}</div>
                    <div className="ov-row-sub">{p.email}</div>
                  </div>
                  <StatusBadge status={p.status} role={p.role} />
                  <span className="ov-row-time">{timeAgo(p.created_at)}</span>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>
    </>
  );
}

function StatusBadge({ status, role }) {
  if (status === "pending") return <Badge tone="warn">Pending</Badge>;
  if (status === "rejected") return <Badge tone="danger">Rejected</Badge>;
  const label = role === "super_admin" ? "Super admin" : role.charAt(0).toUpperCase() + role.slice(1);
  return <Badge tone={role === "teacher" ? "info" : role === "student" ? "neutral" : "violet"}>{label}</Badge>;
}

function AttentionQueue({ queue, isSuperAdmin, loading }) {
  const items = [
    isSuperAdmin && {
      key: "pending",
      value: queue?.pending,
      one: "account waiting for approval",
      many: "accounts waiting for approval",
      to: "/admin/approvals",
      cta: "Review accounts",
    },
    {
      key: "needsReview",
      value: queue?.needsReview,
      one: "auto-failed submission to check",
      many: "auto-failed submissions to check",
      to: "/teacher/review",
      cta: "Review submissions",
    },
    {
      key: "unassignedTeachers",
      value: queue?.unassignedTeachers,
      one: "teacher not assigned to a course",
      many: "teachers not assigned to a course",
      hint: "Teachers only see students on their course rosters.",
      to: "/admin/courses",
      cta: "Assign teachers",
    },
    {
      key: "upcomingClasses",
      value: queue?.upcomingClasses,
      one: "live class in the next 7 days",
      many: "live classes in the next 7 days",
      to: "/classes",
      cta: "View classes",
      informational: true,
    },
  ].filter(Boolean);

  const actionable = items.filter((i) => !i.informational && i.value > 0);

  return (
    <Panel title="Needs attention" className="ov-queue" bodyClassName="ov-queue-body">
      {!loading && actionable.length === 0 && (
        <p className="ov-queue-clear">Nothing is waiting on you right now.</p>
      )}
      <ul className="ov-queue-list">
        {items.map((it) => {
          const v = it.value;
          const active = !it.informational && v > 0;
          return (
            <li key={it.key} className={`ov-queue-item${active ? " ov-queue-item-active" : ""}`}>
              <span className="ov-queue-num">
                {loading ? <Skeleton width={28} height={28} /> : v === null ? "—" : v}
              </span>
              <div className="ov-queue-text">
                <div className="ov-queue-label">{v === 1 ? it.one : it.many}</div>
                {it.hint && active && <div className="ov-queue-hint">{it.hint}</div>}
                {v === null && !loading && (
                  <div className="ov-queue-hint">Couldn't load this count.</div>
                )}
              </div>
              <Button variant={active ? "primary" : "ghost"} to={it.to}>
                {it.cta}
              </Button>
            </li>
          );
        })}
      </ul>
    </Panel>
  );
}

function Pulse({ pulse, loading }) {
  const rows = [
    { label: "Active students", value: pulse?.students },
    { label: "Teachers", value: pulse?.teachers },
    { label: "Courses", value: pulse?.courses },
    { label: "Paid plans", value: pulse?.paidSubs },
    {
      label: "Revenue",
      value: pulse?.revenue,
      format: (v) => `৳${taka.format(v)}`,
      note: "Completed payments, including demo checkouts.",
    },
  ];
  return (
    <Panel title="Platform" className="ov-pulse" bodyClassName="ov-pulse-body">
      <dl className="ov-pulse-list">
        {rows.map((r) => (
          <div key={r.label} className="ov-pulse-row" title={r.note}>
            <dt>{r.label}</dt>
            <dd>
              {loading ? (
                <Skeleton width={48} height={18} />
              ) : r.value === null || r.value === undefined ? (
                "—"
              ) : r.format ? (
                r.format(r.value)
              ) : (
                r.value
              )}
            </dd>
          </div>
        ))}
      </dl>
    </Panel>
  );
}

function ActivityChart({ days }) {
  const max = Math.max(1, ...days.map((d) => Math.max(d.signups, d.submissions)));
  const totals = days.reduce(
    (acc, d) => ({ signups: acc.signups + d.signups, submissions: acc.submissions + d.submissions }),
    { signups: 0, submissions: 0 }
  );
  const fmt = (d) => d.toLocaleDateString(undefined, { day: "numeric", month: "short" });
  const empty = totals.signups + totals.submissions === 0;

  return (
    <div>
      <div className="ov-legend">
        <span className="ov-legend-item">
          <span className="ov-swatch ov-swatch-a" /> Sign-ups <strong>{totals.signups}</strong>
        </span>
        <span className="ov-legend-item">
          <span className="ov-swatch ov-swatch-b" /> Submissions <strong>{totals.submissions}</strong>
        </span>
      </div>
      {empty ? (
        <p className="ov-chart-empty">No sign-ups or submissions in the last {days.length} days.</p>
      ) : (
        <div
          className="ov-chart"
          role="img"
          aria-label={`Last ${days.length} days: ${totals.signups} sign-ups and ${totals.submissions} submissions.`}
        >
          {days.map((d, i) => (
            <div
              key={i}
              className="ov-day"
              title={`${fmt(d.date)}: ${d.signups} sign-ups, ${d.submissions} submissions`}
            >
              <div className="ov-day-bars">
                <span className="ov-bar ov-bar-a" style={{ height: `${(d.signups / max) * 100}%` }} />
                <span className="ov-bar ov-bar-b" style={{ height: `${(d.submissions / max) * 100}%` }} />
              </div>
              <span className="ov-tick">
                {i === days.length - 1 ? "Today" : i === 0 || i === Math.floor(days.length / 2) ? fmt(d.date) : ""}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function ListSkeleton() {
  return (
    <div style={{ padding: 18, display: "grid", gap: 14 }}>
      {[0, 1, 2, 3].map((i) => (
        <Skeleton key={i} height={16} width={`${85 - i * 12}%`} />
      ))}
    </div>
  );
}
