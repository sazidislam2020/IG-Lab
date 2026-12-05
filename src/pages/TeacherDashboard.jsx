import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { supabase } from "../lib/supabase";
import { useAuth } from "../contexts/AuthContext";
import { PageHeader, Panel, Button, Badge, EmptyState, Skeleton, Dialog, useToast } from "../components/admin/ui";
import { timeAgo, fullDate, displayName } from "../components/admin/format";
import { useLang } from "../i18n/LanguageContext";
import SchoolRequestForm from "../components/SchoolRequestForm";
import ContactButtons from "../components/ContactButtons";
import "./TeacherPages.css";

const WEEK_MS = 7 * 24 * 3600 * 1000;
const headCount = (q) => q.then(({ count }) => count || 0);

async function loadOverview(me, isAdmin) {
  const weekAgo = new Date(Date.now() - WEEK_MS).toISOString();
  const soon = new Date(Date.now() - 2 * 3600 * 1000).toISOString();
  const subSelect = "id, passed, graded_by, created_at, profiles!submissions_user_id_fkey(full_name, email), tasks!submissions_task_id_fkey(title)";

  let classes = supabase
    .from("live_classes")
    .select("id, title, scheduled_at, duration_min, status")
    .gte("scheduled_at", soon)
    .neq("status", "ended")
    .order("scheduled_at")
    .limit(4);
  if (!isAdmin) classes = classes.eq("host_id", me);

  const courses = isAdmin
    ? supabase.from("courses").select("id, title, course_enrollments(count)").order("created_at")
        .then(({ data }) => data || [])
    : supabase
        .from("course_teachers")
        .select("course_id, courses(id, title, course_enrollments(count))")
        .eq("teacher_id", me)
        .then(({ data }) => (data || []).map((r) => r.courses).filter(Boolean));

  // RLS scopes every query below to the teacher's own students.
  const [students, total, passed, waitingCount, week, waiting, latest, myCourses, upcoming] = await Promise.all([
    headCount(supabase.from("profiles").select("id", { count: "exact", head: true }).eq("role", "student").eq("status", "approved")),
    headCount(supabase.from("submissions").select("id", { count: "exact", head: true })),
    headCount(supabase.from("submissions").select("id", { count: "exact", head: true }).eq("passed", true)),
    headCount(supabase.from("submissions").select("id", { count: "exact", head: true }).eq("passed", false).eq("graded_by", "auto")),
    supabase.from("submissions").select("user_id, passed").gte("created_at", weekAgo).then(({ data }) => data || []),
    supabase.from("submissions").select(subSelect).eq("passed", false).eq("graded_by", "auto")
      .order("created_at", { ascending: false }).limit(5).then(({ data }) => data || []),
    supabase.from("submissions").select(subSelect).order("created_at", { ascending: false }).limit(8)
      .then(({ data }) => data || []),
    courses,
    classes.then(({ data }) => data || []),
  ]);

  return {
    students,
    total,
    passRate: total ? Math.round((passed / total) * 100) : null,
    waitingCount,
    weekSubs: week.length,
    weekActive: new Set(week.map((s) => s.user_id)).size,
    waiting,
    latest,
    myCourses,
    upcoming,
  };
}

export default function TeacherDashboard() {
  const { profile, isAdmin } = useAuth();
  const [data, setData] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!profile?.id) return;
    let cancelled = false;
    loadOverview(profile.id, isAdmin)
      .then((d) => !cancelled && setData(d))
      .catch((e) => !cancelled && setError(e.message || String(e)));
    return () => {
      cancelled = true;
    };
  }, [profile?.id, isAdmin]);

  const first = profile?.full_name?.trim().split(" ")[0];

  return (
    <>
      <PageHeader
        title={first ? `Welcome back, ${first}` : "Overview"}
        description={isAdmin ? "Teaching activity across every course." : "Your students' work and what needs you today."}
        actions={
          <Button variant="primary" to="/teacher/review">
            Review submissions{data?.waitingCount ? ` (${data.waitingCount})` : ""}
          </Button>
        }
      />

      {error && <div className="adm-notice adm-notice-danger" style={{ marginBottom: 16 }}>Could not load your overview: {error}</div>}

      {!data && !error ? (
        <OverviewSkeleton />
      ) : data ? (
        <>
          {!isAdmin && data.myCourses.length === 0 && (
            <div className="adm-notice adm-notice-warn" style={{ marginBottom: 16 }}>
              You aren't assigned to a course yet, so you won't see any students. An admin can add you from Courses, then Teachers.
            </div>
          )}

          <div className="tv-kpis">
            <Kpi value={data.students} label={isAdmin ? "Students" : "Your students"} />
            <Kpi value={data.weekActive} label="Active this week" />
            <Kpi value={data.weekSubs} label="Submissions this week" />
            <Kpi value={data.passRate === null ? "–" : `${data.passRate}%`} label="Pass rate" sub={`of ${data.total} submissions`} />
          </div>

          <div className="tv-grid">
            <Panel
              title="Waiting for your review"
              action={data.waitingCount > 0 && <Link className="adm-link" to="/teacher/review">See all {data.waitingCount}</Link>}
              bodyClassName="tv-flush"
            >
              {data.waiting.length === 0 ? (
                <div className="tv-clear">Nothing to review. Failed submissions show up here so you can take a second look.</div>
              ) : (
                <ul className="tv-list">
                  {data.waiting.map((s) => (
                    <li key={s.id}>
                      <Link to={`/teacher/review?open=${s.id}`} className="tv-list-row">
                        <span className="tv-list-main">
                          <span className="tv-list-title">{s.tasks?.title || "Task"}</span>
                          <span className="tv-list-sub">{displayName(s.profiles)}</span>
                        </span>
                        <span className="tv-list-meta" title={fullDate(s.created_at)}>{timeAgo(s.created_at)}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </Panel>

            <div className="tv-stack">
              <Panel title={isAdmin ? "Courses" : "Your courses"} bodyClassName="tv-flush">
                {data.myCourses.length === 0 ? (
                  <div className="tv-clear tv-quiet">No courses yet.</div>
                ) : (
                  <ul className="tv-list">
                    {data.myCourses.map((c) => (
                      <li key={c.id} className="tv-list-row tv-static">
                        <span className="tv-list-title">{c.title}</span>
                        <span className="tv-list-meta">{c.course_enrollments?.[0]?.count || 0} students</span>
                      </li>
                    ))}
                  </ul>
                )}
              </Panel>

              <Panel title="Upcoming live classes" action={<Link className="adm-link" to="/classes">All classes</Link>} bodyClassName="tv-flush">
                {data.upcoming.length === 0 ? (
                  <div className="tv-clear tv-quiet">
                    No classes scheduled. <Link className="adm-link" to="/classes/create">Schedule one</Link>
                  </div>
                ) : (
                  <ul className="tv-list">
                    {data.upcoming.map((c) => (
                      <li key={c.id}>
                        <Link to={`/classes/${c.id}`} className="tv-list-row">
                          <span className="tv-list-main">
                            <span className="tv-list-title">{c.title}</span>
                            <span className="tv-list-sub">
                              {new Date(c.scheduled_at).toLocaleString(undefined, { weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}
                              , {c.duration_min} min
                            </span>
                          </span>
                          {c.status === "live" && <Badge tone="danger">Live now</Badge>}
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </Panel>
            </div>
          </div>

          <Panel title="Latest submissions" action={<Link className="adm-link" to="/teacher/review?show=all">All submissions</Link>} bodyClassName="tv-flush" className="tv-section">
            {data.latest.length === 0 ? (
              <EmptyState title="No submissions yet">Your students' work appears here as soon as they submit a task.</EmptyState>
            ) : (
              <table className="adm-table">
                <thead>
                  <tr>
                    <th>Student</th>
                    <th>Task</th>
                    <th>Result</th>
                    <th className="adm-cell-right">When</th>
                  </tr>
                </thead>
                <tbody>
                  {data.latest.map((s) => (
                    <tr key={s.id}>
                      <td className="adm-cell-primary"><span className="adm-person-name">{displayName(s.profiles)}</span></td>
                      <td data-label="Task">
                        <Link className="tv-plain-link" to={`/teacher/review?show=all&open=${s.id}`}>{s.tasks?.title || "Task"}</Link>
                      </td>
                      <td data-label="Result"><ResultBadge sub={s} /></td>
                      <td data-label="When" className="adm-cell-muted adm-cell-right" title={fullDate(s.created_at)}>{timeAgo(s.created_at)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </Panel>
        </>
      ) : null}

      {!isAdmin && profile?.id && <GrowthCards profile={profile} />}
    </>
  );
}

/** "Start a school pilot" and "Your partner link" cards for teachers. */
function GrowthCards({ profile }) {
  const { t, n } = useLang();
  const [pilotOpen, setPilotOpen] = useState(false);
  const [partners, setPartners] = useState(null);
  const [toast, showToast] = useToast();

  useEffect(() => {
    let live = true;
    supabase.rpc("my_referral_stats").then(({ data, error }) => {
      if (live) setPartners(error ? [] : Array.isArray(data) ? data : []);
    });
    return () => {
      live = false;
    };
  }, []);

  async function copy(text) {
    try {
      await navigator.clipboard.writeText(text);
      showToast(t("school.tp_link_copied"));
    } catch {
      /* clipboard blocked; the link is still selectable */
    }
  }

  return (
    <div className="tv-grid tv-section">
      <Panel title={t("school.tp_pilot_title")}>
        <p style={{ margin: "0 0 14px", color: "var(--txt-sec)" }}>{t("school.tp_pilot_body")}</p>
        <Button variant="primary" onClick={() => setPilotOpen(true)} style={{ minHeight: 44 }}>{t("school.tp_pilot_btn")}</Button>
      </Panel>

      <Panel title={t("school.tp_partner_title")}>
        {partners === null ? (
          <Skeleton height={60} />
        ) : partners.length === 0 ? (
          <>
            <p style={{ margin: "0 0 14px", color: "var(--txt-sec)" }}>{t("school.tp_not_partner")}</p>
            <ContactButtons topic="general" />
          </>
        ) : (
          partners.map((p) => {
            const link = `${window.location.origin}/?ref=${encodeURIComponent(p.code)}`;
            const wa = `https://wa.me/?text=${encodeURIComponent(t("school.tp_share_text", { link }))}`;
            return (
              <div key={p.code} style={{ display: "grid", gap: 12 }}>
                <p style={{ margin: 0, color: "var(--txt-sec)" }}>{t("school.tp_partner_body")}</p>
                <div className="st-pay-copy">
                  <span className="st-pay-copy-value" style={{ overflowWrap: "anywhere" }}>{link}</span>
                </div>
                <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                  <Button onClick={() => copy(link)} style={{ minHeight: 44 }}>{t("school.tp_copy_link")}</Button>
                  <a className="adm-btn" href={wa} target="_blank" rel="noreferrer" style={{ minHeight: 44 }}>{t("school.tp_share_wa")}</a>
                </div>
                <dl style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: 8, margin: 0 }}>
                  {[["signups", "tp_signups"], ["trials", "tp_trials"], ["paying", "tp_paying"]].map(([k, label]) => (
                    <div key={k} style={{ display: "flex", flexDirection: "column-reverse", padding: "10px 12px", border: "1px solid var(--border)", borderRadius: 8, minWidth: 0 }}>
                      <dt className="tv-kpi-label" style={{ overflowWrap: "anywhere" }}>{t(`school.${label}`)}</dt>
                      <dd className="tv-kpi-value" style={{ margin: 0, fontSize: 22 }}>{n(p[k] ?? 0)}</dd>
                    </div>
                  ))}
                </dl>
                {p.coupon_code && <p style={{ margin: 0 }}>{t("school.tp_coupon", { code: p.coupon_code })}</p>}
              </div>
            );
          })
        )}
      </Panel>

      {pilotOpen && (
        <Dialog title={t("school.tp_pilot_dialog")} onClose={() => setPilotOpen(false)} width={560}>
          <SchoolRequestForm
            compact
            initialKind="pilot"
            source="teacher_dashboard"
            defaults={{
              name: profile.full_name || "",
              email: profile.email || "",
              phone: profile.phone || "",
              school: profile.school_name || "",
              role: "teacher",
            }}
          />
        </Dialog>
      )}
      {toast}
    </div>
  );
}

export function ResultBadge({ sub }) {
  if (sub.passed) return <Badge tone="success">{sub.graded_by === "manual" ? "Passed by teacher" : "Passed"}</Badge>;
  if (sub.graded_by === "manual") return <Badge tone="danger">Not passed</Badge>;
  return <Badge tone="warn">Failed, needs review</Badge>;
}

function Kpi({ value, label, sub }) {
  return (
    <div className="tv-kpi">
      <div className="tv-kpi-value">{value}</div>
      <div className="tv-kpi-label">{label}</div>
      {sub && <div className="tv-kpi-sub">{sub}</div>}
    </div>
  );
}

function OverviewSkeleton() {
  return (
    <>
      <div className="tv-kpis">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="tv-kpi">
            <Skeleton width={60} height={26} />
            <Skeleton width={110} height={12} style={{ marginTop: 10 }} />
          </div>
        ))}
      </div>
      <div className="adm-table-wrap" style={{ padding: 16 }}>
        <Skeleton height={140} />
      </div>
    </>
  );
}
