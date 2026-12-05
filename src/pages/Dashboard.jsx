import { useEffect, useState } from "react";
import { Link, Navigate } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";
import { supabase } from "../lib/supabase";
import { useSubscription } from "../hooks/useSubscription";
import { loadCourses, nextTask, MODULE_TYPES } from "../lib/studentData";
import { PageHeader, Panel, Button, Badge, EmptyState, Skeleton } from "../components/admin/ui";
import { timeAgo, fullDate } from "../components/admin/format";
import Icon from "../components/Icon";
import { Progress, MyResult } from "../components/StudentBits";
import "./TeacherPages.css";
import "./StudentPages.css";

function greeting() {
  const h = new Date().getHours();
  if (h < 12) return "Good morning";
  if (h < 17) return "Good afternoon";
  return "Good evening";
}

async function loadHome(userId) {
  const [courseData, points, recent, board, classes, settings] = await Promise.all([
    loadCourses(userId),
    supabase.from("points_ledger").select("points").eq("user_id", userId),
    supabase
      .from("submissions")
      .select("id, task_id, passed, graded_by, points_awarded, created_at, tasks!submissions_task_id_fkey(title)")
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .limit(6),
    supabase.rpc("get_leaderboard", { p_limit: 1000 }),
    supabase
      .from("live_classes")
      .select("id, title, scheduled_at, status, host_name, duration_min")
      .or(`scheduled_at.gte.${new Date(Date.now() - 2 * 3600 * 1000).toISOString()},status.eq.live`)
      .neq("status", "ended")
      .order("scheduled_at")
      .limit(3),
    supabase.from("site_settings").select("setting_key, setting_value").in("setting_key", ["lab_access_mode", "learn_access_mode"]),
  ]);

  const ranked = (board.data || []).map((r, i) => ({
    id: r.user_id,
    name: r.display_name,
    points: Number(r.total_points),
    rank: i + 1,
  }));
  const modes = {};
  for (const r of settings.data || []) modes[r.setting_key] = r.setting_value;

  // Course name per task, from the module structure (tasks aren't always on a level).
  const courseOfTask = {};
  for (const c of courseData.courses) for (const m of c.modules) for (const t of m.tasks) courseOfTask[t.id] = c.title;

  return {
    ...courseData,
    points: (points.data || []).reduce((s, p) => s + (Number(p.points) || 0), 0),
    recent: (recent.data || []).map((s) => ({ ...s, course: courseOfTask[s.task_id] })),
    ranked,
    // Only students with points count as "on the board".
    me: ranked.find((r) => r.id === userId && r.points > 0) || null,
    classes: classes.data || [],
    labMode: modes.lab_access_mode || "free",
    learnMode: modes.learn_access_mode || "free",
    error: courseData.error || points.error || recent.error || null,
  };
}

export default function Dashboard() {
  const { user, profile, isTeacher, isAdmin, loading: authLoading } = useAuth();
  const { subscription, isFree, isPaid, loading: subLoading } = useSubscription(user?.id);
  const [data, setData] = useState(null);
  const [failed, setFailed] = useState("");

  const isStaff = isAdmin || isTeacher;

  useEffect(() => {
    if (!user?.id || isStaff) return;
    let cancelled = false;
    loadHome(user.id)
      .then((d) => !cancelled && setData(d))
      .catch((e) => !cancelled && setFailed(e.message || String(e)));
    return () => {
      cancelled = true;
    };
  }, [user?.id, isStaff]);

  // Staff work from their own area.
  if (isAdmin) return <Navigate to="/admin" replace />;
  if (isTeacher) return <Navigate to="/teacher" replace />;

  if (!authLoading && !profile) {
    return (
      <EmptyState
        title="Couldn't load your account"
        action={<Button variant="primary" onClick={() => window.location.reload()}>Try again</Button>}
      >
        Check your internet connection. Your progress is saved.
      </EmptyState>
    );
  }

  const first = profile?.full_name?.trim().split(" ")[0] || profile?.email?.split("@")[0] || "there";

  if (failed) {
    return (
      <>
        <PageHeader title={`${greeting()}, ${first}`} />
        <div className="adm-notice adm-notice-danger">Couldn't load your dashboard: {failed}</div>
      </>
    );
  }

  if (!data) return <HomeSkeleton title={`${greeting()}, ${first}`} />;

  const mine = data.courses.filter((c) => data.enrolled.has(c.id));
  const ctx = { isStudent: true, isFree, passed: data.passed };
  // Up next: the course already in progress comes first, then the rest in order.
  const ordered = [...mine].sort((a, b) => Number(b.done > 0 && b.pct < 100) - Number(a.done > 0 && a.pct < 100));
  let upNext = null;
  for (const c of ordered) {
    const n = nextTask(c, ctx);
    if (n) {
      upNext = { ...n, course: c };
      break;
    }
  }

  const top = data.ranked.filter((r) => r.points > 0).slice(0, 5);
  const meOffBoard = data.me && data.me.rank > 5;

  return (
    <>
      <PageHeader
        title={`${greeting()}, ${first}`}
        description={mine.length ? "Here's where you left off." : "Pick a course to start learning."}
      />

      {data.error && <div className="adm-notice adm-notice-danger" style={{ marginBottom: 16 }}>Some of your data couldn't be loaded: {data.error.message || String(data.error)}</div>}

      <UpNext upNext={upNext} mine={mine} />

      {!subLoading && isFree && (
        <div className="st-plan">
          <span>
            <strong>You're on the free plan.</strong> Free modules are open to you; paid modules need a plan.
          </span>
          <Button to="/payment">See plans</Button>
        </div>
      )}
      {!subLoading && isPaid && subscription && (
        <div className="st-plan st-plan-paid">
          <span>
            <strong>{subscription.plan_name} plan</strong>: every module is open to you
            {subscription.expires_at ? `, until ${new Date(subscription.expires_at).toLocaleDateString()}` : ""}.
          </span>
        </div>
      )}

      <div className="tv-kpis">
        <Kpi value={data.points.toLocaleString()} label="Points" />
        <Kpi value={data.passed.size} label="Tasks passed" />
        <Kpi value={data.me ? `#${data.me.rank}` : "–"} label="Leaderboard" sub={data.me ? `of ${data.ranked.length} students` : "Pass a task to join"} />
        <Kpi value={mine.length} label={mine.length === 1 ? "Course" : "Courses"} />
      </div>

      <div className="tv-grid">
        <div className="tv-stack">
          <Panel
            title="Your courses"
            action={<Link className="adm-link" to="/courses">{mine.length ? "All courses" : "Browse"}</Link>}
            bodyClassName="tv-flush"
          >
            {mine.length === 0 ? (
              <div className="tv-clear tv-quiet">
                You haven't joined a course yet. <Link className="adm-link" to="/courses">Browse courses</Link>
              </div>
            ) : (
              <ul className="tv-list">
                {mine.map((c) => (
                  <li key={c.id}>
                    <Link to={`/courses/${c.id}`} className="tv-list-row">
                      <span className="tv-list-main st-grow">
                        <span className="tv-list-title">{c.title}</span>
                        <span className="tv-list-sub">
                          {c.pct === 100 ? "Completed" : `${c.done} of ${c.total} tasks`}
                        </span>
                        <Progress pct={c.pct} />
                      </span>
                      <span className="st-pct">{c.pct}%</span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Panel>

          <Panel
            title="Recent work"
            action={data.recent.length > 0 && <Link className="adm-link" to="/profile">All work</Link>}
            bodyClassName="tv-flush"
          >
            {data.recent.length === 0 ? (
              <div className="tv-clear tv-quiet">Your submissions show up here once you hand in a task.</div>
            ) : (
              <table className="adm-table">
                <thead>
                  <tr>
                    <th>Task</th>
                    <th>Result</th>
                    <th className="adm-cell-right">When</th>
                  </tr>
                </thead>
                <tbody>
                  {data.recent.map((s) => (
                    <tr key={s.id}>
                      <td className="adm-cell-primary">
                        <Link className="tv-plain-link adm-person-name" to={`/tasks/${s.task_id}`}>{s.tasks?.title || "Task"}</Link>
                        {s.course && <div className="tv-list-sub">{s.course}</div>}
                      </td>
                      <td data-label="Result"><MyResult sub={s} /></td>
                      <td data-label="When" className="adm-cell-muted adm-cell-right" title={fullDate(s.created_at)}>{timeAgo(s.created_at)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </Panel>
        </div>

        <div className="tv-stack">
          <Panel title="Live classes" action={<Link className="adm-link" to="/classes">All classes</Link>} bodyClassName="tv-flush">
            {data.classes.length === 0 ? (
              <div className="tv-clear tv-quiet">No classes scheduled right now.</div>
            ) : (
              <ul className="tv-list">
                {data.classes.map((c) => (
                  <li key={c.id}>
                    <Link to={`/classes/${c.id}`} className="tv-list-row">
                      <span className="tv-list-main">
                        <span className="tv-list-title">{c.title}</span>
                        <span className="tv-list-sub">
                          {new Date(c.scheduled_at).toLocaleString(undefined, { weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}
                          {c.host_name ? `, with ${c.host_name.split("@")[0]}` : ""}
                        </span>
                      </span>
                      {c.status === "live" && <Badge tone="danger">Live now</Badge>}
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Panel>

          <Panel title="Leaderboard" action={<Link className="adm-link" to="/leaderboard">Full board</Link>} bodyClassName="tv-flush">
            {top.length === 0 ? (
              <div className="tv-clear tv-quiet">No points earned yet. Pass a task to be first.</div>
            ) : (
              <ol className="tv-list st-board">
                {top.map((r) => <BoardRow key={r.id} r={r} me={r.id === user.id} />)}
                {meOffBoard && <BoardRow r={data.me} me gap />}
              </ol>
            )}
          </Panel>

          <Panel title="Practice" bodyClassName="tv-flush">
            <ul className="tv-list">
              <Tool to="/sandbox" icon="code" title="Code sandbox" sub="Write and run code freely" />
              <Tool
                to="/learn"
                icon="bolt"
                title="Learning engine"
                sub="Reading, SQL and Python labs"
                lock={data.learnMode === "paid" && isFree ? "Paid plan" : null}
              />
              <Tool
                to="/simulation"
                icon="play"
                title="Robot lab"
                sub="Program a robot in 3D"
                lock={data.labMode === "restricted" ? "Staff only" : data.labMode === "paid" && isFree ? "Paid plan" : null}
              />
              <Tool to="/projects" icon="folder" title="Projects" sub="Build something of your own" />
            </ul>
          </Panel>
        </div>
      </div>
    </>
  );
}

function UpNext({ upNext, mine }) {
  if (mine.length === 0) {
    return (
      <section className="st-next">
        <div className="st-next-text">
          <div className="st-next-kicker">Start here</div>
          <div className="st-next-title">Choose your first course</div>
          <div className="st-next-sub">Join a course to get tasks, points and a certificate when you finish.</div>
        </div>
        <Button variant="primary" to="/courses">Browse courses</Button>
      </section>
    );
  }
  if (!upNext) {
    const allDone = mine.every((c) => c.pct === 100);
    return (
      <section className="st-next">
        <div className="st-next-text">
          <div className="st-next-kicker">{allDone ? "All caught up" : "Up next"}</div>
          <div className="st-next-title">
            {allDone ? "You've finished every course you joined" : "Your next modules are locked"}
          </div>
          <div className="st-next-sub">
            {allDone ? "Pick a new course to keep going." : "Open a course to see what unlocks them."}
          </div>
        </div>
        <Button variant="primary" to="/courses">{allDone ? "Find a course" : "See your courses"}</Button>
      </section>
    );
  }
  const { task, module, course } = upNext;
  const type = MODULE_TYPES[module.module_type];
  return (
    <section className="st-next">
      <div className="st-next-text">
        <div className="st-next-kicker">Up next in {course.title}</div>
        <div className="st-next-title">{task.title}</div>
        <div className="st-next-sub">
          {module.title}
          {type ? `, ${type.label.toLowerCase()}` : ""}
          {task.points_value ? `. Worth ${task.points_value} points.` : "."}
        </div>
      </div>
      <Button variant="primary" to={`/tasks/${task.id}`}>
        Start task <Icon name="arrowRight" size={15} />
      </Button>
    </section>
  );
}

function BoardRow({ r, me, gap }) {
  return (
    <li className={`st-board-row${me ? " st-board-me" : ""}${gap ? " st-board-gap" : ""}`}>
      <span className="st-board-rank">{r.rank}</span>
      <span className="st-board-name">{me ? `${r.name} (you)` : r.name}</span>
      <span className="st-board-pts">{r.points.toLocaleString()} pts</span>
    </li>
  );
}

function Tool({ to, icon, title, sub, lock }) {
  return (
    <li>
      <Link to={to} className="tv-list-row">
        <span className="st-tool-icon" aria-hidden="true"><Icon name={icon} size={17} /></span>
        <span className="tv-list-main st-grow">
          <span className="tv-list-title">{title}</span>
          <span className="tv-list-sub">{sub}</span>
        </span>
        {lock && <Badge tone="warn">{lock}</Badge>}
      </Link>
    </li>
  );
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

function HomeSkeleton({ title }) {
  return (
    <>
      <PageHeader title={title} />
      <div className="st-next">
        <div style={{ flex: 1 }}>
          <Skeleton width={140} height={12} />
          <Skeleton width={260} height={22} style={{ marginTop: 10 }} />
        </div>
      </div>
      <div className="tv-kpis">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="tv-kpi">
            <Skeleton width={60} height={26} />
            <Skeleton width={100} height={12} style={{ marginTop: 10 }} />
          </div>
        ))}
      </div>
      <div className="adm-table-wrap" style={{ padding: 16 }}>
        <Skeleton height={140} />
      </div>
    </>
  );
}
