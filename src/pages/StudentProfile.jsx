import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";
import { supabase } from "../lib/supabase";
import { useSubscription } from "../hooks/useSubscription";
import { loadCourses } from "../lib/studentData";
import { PageHeader, Panel, Button, Skeleton } from "../components/admin/ui";
import { timeAgo, fullDate, ROLE_LABELS } from "../components/admin/format";
import { Progress, MyResult } from "../components/StudentBits";
import DesignedCertificate from "../components/design/DesignedCertificate";
import "./TeacherPages.css";
import "./StudentPages.css";

const PAGE = 20;

export default function StudentProfile() {
  const { user, profile } = useAuth();
  const { subscription, isPaid, loading: subLoading } = useSubscription(user?.id);
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [shown, setShown] = useState(PAGE);

  useEffect(() => {
    if (!user?.id) return;
    let cancelled = false;
    (async () => {
      const [courses, points, subs, certs] = await Promise.all([
        loadCourses(user.id),
        supabase.from("points_ledger").select("points").eq("user_id", user.id),
        supabase
          .from("submissions")
          .select("id, task_id, language, passed, graded_by, points_awarded, created_at, tasks!submissions_task_id_fkey(title)")
          .eq("user_id", user.id)
          .order("created_at", { ascending: false }),
        supabase.from("certificates").select("*").eq("user_id", user.id).order("earned_at", { ascending: false }),
      ]);
      if (cancelled) return;
      const err = courses.error || points.error || subs.error || certs.error;
      if (err) setError(err.message);
      const courseOfTask = {};
      for (const c of courses.courses) for (const m of c.modules) for (const t of m.tasks) courseOfTask[t.id] = c.title;
      setData({
        mine: courses.courses.filter((c) => courses.enrolled.has(c.id)),
        passedCount: courses.passed.size,
        points: (points.data || []).reduce((s, p) => s + (Number(p.points) || 0), 0),
        subs: (subs.data || []).map((s) => ({ ...s, course: courseOfTask[s.task_id] })),
        certs: certs.data || [],
      });
    })();
    return () => {
      cancelled = true;
    };
  }, [user?.id]);

  const email = profile?.email || user?.email || "";
  const name = profile?.full_name?.trim() || email.split("@")[0] || "You";

  return (
    <>
      <PageHeader
        title={
          <span className="st-profile-head">
            <span className="adm-avatar st-profile-avatar" aria-hidden="true">{name.charAt(0).toUpperCase()}</span>
            <span>{name}</span>
          </span>
        }
        description={
          <>
            {email}
            {profile?.role && `, ${ROLE_LABELS[profile.role] || profile.role}`}
            {profile?.created_at && `, joined ${new Date(profile.created_at).toLocaleDateString(undefined, { month: "long", year: "numeric" })}`}
          </>
        }
      />

      {error && <div className="adm-notice adm-notice-danger" style={{ marginBottom: 14 }}>Some of your data couldn't be loaded: {error}</div>}

      {!data ? (
        <>
          <div className="tv-kpis">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="tv-kpi">
                <Skeleton width={60} height={26} />
                <Skeleton width={100} height={12} style={{ marginTop: 10 }} />
              </div>
            ))}
          </div>
          <Skeleton height={200} />
        </>
      ) : (
        <>
          <div className="tv-kpis">
            <Kpi value={data.points.toLocaleString()} label="Points" />
            <Kpi value={data.passedCount} label="Tasks passed" />
            <Kpi value={data.subs.length} label="Submissions" />
            <Kpi value={data.certs.length} label={data.certs.length === 1 ? "Certificate" : "Certificates"} />
          </div>

          <div className="tv-grid">
            <Panel title="Your courses" action={<Link className="adm-link" to="/courses">All courses</Link>} bodyClassName="tv-flush">
              {data.mine.length === 0 ? (
                <div className="tv-clear tv-quiet">
                  You haven't joined a course yet. <Link className="adm-link" to="/courses">Browse courses</Link>
                </div>
              ) : (
                <ul className="tv-list">
                  {data.mine.map((c) => (
                    <li key={c.id}>
                      <Link to={`/courses/${c.id}`} className="tv-list-row">
                        <span className="tv-list-main st-grow">
                          <span className="tv-list-title">{c.title}</span>
                          <span className="tv-list-sub">{c.pct === 100 ? "Completed" : `${c.done} of ${c.total} tasks`}</span>
                          <Progress pct={c.pct} />
                        </span>
                        <span className="st-pct">{c.pct}%</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </Panel>

            <Panel title="Plan">
              {subLoading ? (
                <Skeleton height={40} />
              ) : isPaid && subscription ? (
                <>
                  <div className="st-plan-name">{subscription.plan_name}</div>
                  <p className="st-plan-note">
                    Active
                    {subscription.expires_at ? ` until ${new Date(subscription.expires_at).toLocaleDateString()}` : ""}.
                  </p>
                  <Button to="/my-plan">My plan</Button>
                </>
              ) : (
                <>
                  <div className="st-plan-name">Free</div>
                  <p className="st-plan-note">Free modules and free courses are open to you. A paid plan opens the rest.</p>
                  <Button to="/pricing">See plans</Button>
                </>
              )}
            </Panel>
          </div>

          {data.certs.length > 0 && (
            <section className="tv-section">
              <h2 className="st-h2">Certificates</h2>
              <div className="st-certs">
                {data.certs.map((cert) => (
                  <div key={cert.id} className="st-cert-card">
                    <div className="st-cert-name">{cert.course_name}</div>
                    <div className="st-cert-date">Earned {new Date(cert.earned_at).toLocaleDateString()}</div>
                    <DesignedCertificate certificate={cert} profile={profile} width={280} />
                  </div>
                ))}
              </div>
            </section>
          )}

          <Panel title="Your work" bodyClassName="tv-flush" className="tv-section">
            {data.subs.length === 0 ? (
              <div className="tv-clear tv-quiet">Nothing handed in yet. Your submissions will be listed here.</div>
            ) : (
              <>
                <table className="adm-table">
                  <thead>
                    <tr>
                      <th>Task</th>
                      <th>Result</th>
                      <th className="adm-cell-right">Handed in</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.subs.slice(0, shown).map((s) => (
                      <tr key={s.id}>
                        <td className="adm-cell-primary">
                          <Link className="tv-plain-link adm-person-name" to={`/tasks/${s.task_id}`}>{s.tasks?.title || "Task"}</Link>
                          <div className="tv-row-sub">
                            {s.course && <span>{s.course}</span>}
                            {s.language && <span className="tv-lang">{s.language}</span>}
                          </div>
                        </td>
                        <td data-label="Result"><MyResult sub={s} /></td>
                        <td data-label="Handed in" className="adm-cell-muted adm-cell-right" title={fullDate(s.created_at)}>{timeAgo(s.created_at)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <div className="adm-table-foot">
                  <span>{data.subs.length} submission{data.subs.length === 1 ? "" : "s"}</span>
                  {data.subs.length > shown && <Button variant="ghost" onClick={() => setShown((n) => n + PAGE)}>Show more</Button>}
                </div>
              </>
            )}
          </Panel>
        </>
      )}
    </>
  );
}

function Kpi({ value, label }) {
  return (
    <div className="tv-kpi">
      <div className="tv-kpi-value">{value}</div>
      <div className="tv-kpi-label">{label}</div>
    </div>
  );
}
