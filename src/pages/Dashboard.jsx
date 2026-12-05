import { useEffect, useState } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";
import { supabase } from "../lib/supabase";
import { useSubscription } from "../hooks/useSubscription";
import { useEntitlements, billingChanged } from "../contexts/EntitlementsContext";
import { track } from "../lib/analytics";
import { loadCourses, nextTask, MODULE_TYPES } from "../lib/studentData";
import { PageHeader, Panel, Button, Badge, EmptyState, Skeleton } from "../components/admin/ui";
import { fullDate } from "../components/admin/format";
import { useLang } from "../i18n/LanguageContext";
import Icon from "../components/Icon";
import { Progress, MyResult } from "../components/StudentBits";
import "./TeacherPages.css";
import "./StudentPages.css";

function greeting(t) {
  const h = new Date().getHours();
  if (h < 12) return t("app.greet_morning");
  if (h < 17) return t("app.greet_afternoon");
  return t("app.greet_evening");
}

/** "2 days ago" in the current language. */
function agoText(date, t, n) {
  const mins = Math.floor((Date.now() - new Date(date).getTime()) / 60000);
  if (mins < 1) return t("app.ago_now");
  if (mins < 60) return t("app.ago_min", { n: n(mins) });
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return hrs === 1 ? t("app.ago_hour") : t("app.ago_hours", { n: n(hrs) });
  const days = Math.floor(hrs / 24);
  if (days < 30) return days === 1 ? t("app.ago_yesterday") : t("app.ago_days", { n: n(days) });
  return new Date(date).toLocaleDateString();
}

const locale = (lang) => (lang === "bn" ? "bn-BD" : undefined);
const num = (v, n) => n(Number(v || 0).toLocaleString("en-US"));

async function loadHome(userId) {
  const [courseData, points, recent, board, classes] = await Promise.all([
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
  ]);

  const ranked = (board.data || []).map((r, i) => ({
    id: r.user_id,
    name: r.display_name,
    points: Number(r.total_points),
    rank: i + 1,
  }));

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

    error: courseData.error || points.error || recent.error || null,
  };
}

export default function Dashboard() {
  const { user, profile, isTeacher, isAdmin, isParent, loading: authLoading } = useAuth();
  const { t, n, lang } = useLang();
  const { subscription, isFree, isPaid, loading: subLoading } = useSubscription(user?.id);
  const ent = useEntitlements();
  const [data, setData] = useState(null);
  const [failed, setFailed] = useState("");
  const [trialBusy, setTrialBusy] = useState(false);
  const [trialErr, setTrialErr] = useState("");
  const navigate = useNavigate();

  const isStaff = isAdmin || isTeacher;
  // New accounts start the trial here in one click, not on the pricing page.
  const canTrial = !!(ent.trial?.enabled && !ent.trial?.used && !ent.isStaff);

  async function startTrial() {
    if (trialBusy) return;
    setTrialBusy(true);
    setTrialErr("");
    const { error } = await supabase.rpc("start_trial");
    setTrialBusy(false);
    if (error) return setTrialErr(error.message);
    track("trial_started", { plan: ent.trial?.plan || "", from: "dashboard" });
    billingChanged();
    navigate("/my-plan?trial=1");
  }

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
        title={t("app.load_account_failed")}
        action={<Button variant="primary" onClick={() => window.location.reload()} style={{ minHeight: 44 }}>{t("app.try_again")}</Button>}
      >
        {t("app.check_connection")}
      </EmptyState>
    );
  }

  const first = profile?.full_name?.trim().split(" ")[0] || profile?.email?.split("@")[0] || t("app.greet_there");
  const hello = t("app.greet", { greeting: greeting(t), name: first });

  if (failed) {
    return (
      <>
        <PageHeader title={hello} />
        <div className="adm-notice adm-notice-danger">{t("app.load_dashboard_failed", { error: failed })}</div>
      </>
    );
  }

  if (!data) return <HomeSkeleton title={hello} />;

  // A parent who doesn't learn here themselves goes to the parent view.
  const noOwnActivity = data.passed.size === 0 && data.recent.length === 0 && data.enrolled.size === 0;
  if (isParent && noOwnActivity) return <Navigate to="/parent" replace />;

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
        title={hello}
        description={mine.length ? t("app.where_left_off") : t("app.pick_course")}
      />

      {data.error && <div className="adm-notice adm-notice-danger" style={{ marginBottom: 16 }}>{t("app.some_data_failed", { error: data.error.message || String(data.error) })}</div>}

      {isParent && (
        <div className="st-plan" style={{ flexWrap: "wrap" }}>
          <span>
            <strong>{t("app.parent_card_title")}.</strong> {t("app.parent_card_text")}
          </span>
          <Button to="/parent" style={{ minHeight: 44 }}>{t("app.parent_card_btn")}</Button>
        </div>
      )}

      {!subLoading && !isPaid && canTrial && (
        <div className="st-plan st-plan-trial">
          <span>
            <strong>{t("app.trial_ready_strong", { days: n(ent.trial.days) })}</strong> {t("app.trial_ready_text")}
            {trialErr && <span className="fg-err" style={{ display: "block" }}>{trialErr}</span>}
          </span>
          <span style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <Button variant="primary" onClick={startTrial} disabled={trialBusy} style={{ minHeight: 44 }}>
              {trialBusy ? t("app.trial_starting") : t("app.trial_start_btn")}
            </Button>
            <Button to="/pricing" style={{ minHeight: 44 }}>{t("app.see_plans")}</Button>
          </span>
        </div>
      )}

      <UpNext upNext={upNext} mine={mine} />

      {!subLoading && !isPaid && !canTrial && (
        <div className="st-plan">
          <span>
            <strong>{t("app.free_plan_strong")}</strong> {t("app.free_plan_text")}
          </span>
          <Button to="/pricing" style={{ minHeight: 44 }}>{t("app.see_plans")}</Button>
        </div>
      )}
      {!subLoading && isPaid && subscription && (
        <div className="st-plan st-plan-paid">
          <span>
            <strong>{subscription.plan_name}</strong>
            {": "}
            {isFree ? t("app.plan_no_paid_modules") : t("app.plan_all_modules")}
            {subscription.expires_at ? `, ${t("app.plan_until", { date: new Date(subscription.expires_at).toLocaleDateString(locale(lang)) })}` : ""}
            {lang === "bn" ? "।" : "."}
          </span>
          <Button variant="ghost" to="/my-plan" style={{ minHeight: 44 }}>{t("app.my_plan")}</Button>
        </div>
      )}

      <div className="tv-kpis">
        <Kpi value={num(data.points, n)} label={t("app.kpi_points")} />
        <Kpi value={n(data.passed.size)} label={t("app.kpi_tasks_passed")} />
        <Kpi value={data.me ? `#${n(data.me.rank)}` : "–"} label={t("app.kpi_leaderboard")} sub={data.me ? t("app.kpi_of_students", { n: n(data.ranked.length) }) : t("app.kpi_join_board")} />
        <Kpi value={n(mine.length)} label={mine.length === 1 ? t("app.kpi_course") : t("app.kpi_courses")} />
      </div>

      <div className="tv-grid">
        <div className="tv-stack">
          <Panel
            title={t("app.your_courses")}
            action={<Link className="adm-link" to="/courses">{mine.length ? t("app.all_courses") : t("app.browse")}</Link>}
            bodyClassName="tv-flush"
          >
            {mine.length === 0 ? (
              <div className="tv-clear tv-quiet">
                {t("app.not_joined")} <Link className="adm-link" to="/courses">{t("app.browse_courses")}</Link>
              </div>
            ) : (
              <ul className="tv-list">
                {mine.map((c) => (
                  <li key={c.id}>
                    <Link to={`/courses/${c.id}`} className="tv-list-row">
                      <span className="tv-list-main st-grow">
                        <span className="tv-list-title">{c.title}</span>
                        <span className="tv-list-sub">
                          {c.pct === 100 ? t("app.completed") : t("app.tasks_of", { done: n(c.done), total: n(c.total) })}
                        </span>
                        <Progress pct={c.pct} />
                      </span>
                      <span className="st-pct">{n(c.pct)}%</span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Panel>

          <Panel
            title={t("app.recent_work")}
            action={data.recent.length > 0 && <Link className="adm-link" to="/profile">{t("app.all_work")}</Link>}
            bodyClassName="tv-flush"
          >
            {data.recent.length === 0 ? (
              <div className="tv-clear tv-quiet">{t("app.recent_empty")}</div>
            ) : (
              <table className="adm-table">
                <thead>
                  <tr>
                    <th>{t("app.col_task")}</th>
                    <th>{t("app.col_result")}</th>
                    <th className="adm-cell-right">{t("app.col_when")}</th>
                  </tr>
                </thead>
                <tbody>
                  {data.recent.map((s) => (
                    <tr key={s.id}>
                      <td className="adm-cell-primary">
                        <Link className="tv-plain-link adm-person-name" to={`/tasks/${s.task_id}`}>{s.tasks?.title || t("app.task_fallback")}</Link>
                        {s.course && <div className="tv-list-sub">{s.course}</div>}
                      </td>
                      <td data-label={t("app.col_result")}><MyResult sub={s} /></td>
                      <td data-label={t("app.col_when")} className="adm-cell-muted adm-cell-right" title={fullDate(s.created_at)}>{agoText(s.created_at, t, n)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </Panel>
        </div>

        <div className="tv-stack">
          <Panel title={t("app.live_classes")} action={<Link className="adm-link" to="/classes">{t("app.all_classes")}</Link>} bodyClassName="tv-flush">
            {data.classes.length === 0 ? (
              <div className="tv-clear tv-quiet">{t("app.no_classes")}</div>
            ) : (
              <ul className="tv-list">
                {data.classes.map((c) => (
                  <li key={c.id}>
                    <Link to={`/classes/${c.id}`} className="tv-list-row">
                      <span className="tv-list-main">
                        <span className="tv-list-title">{c.title}</span>
                        <span className="tv-list-sub">
                          {new Date(c.scheduled_at).toLocaleString(locale(lang), { weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}
                          {c.host_name ? `, ${t("app.with_host", { name: c.host_name.split("@")[0] })}` : ""}
                        </span>
                      </span>
                      {c.status === "live" && <Badge tone="danger">{t("app.live_now")}</Badge>}
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Panel>

          <Panel title={t("app.leaderboard")} action={<Link className="adm-link" to="/leaderboard">{t("app.full_board")}</Link>} bodyClassName="tv-flush">
            {top.length === 0 ? (
              <div className="tv-clear tv-quiet">{t("app.board_empty")}</div>
            ) : (
              <ol className="tv-list st-board">
                {top.map((r) => <BoardRow key={r.id} r={r} me={r.id === user.id} />)}
                {meOffBoard && <BoardRow r={data.me} me gap />}
              </ol>
            )}
          </Panel>

          <Panel title={t("app.practice")} bodyClassName="tv-flush">
            <ul className="tv-list">
              <Tool to="/sandbox" icon="code" title={t("app.tool_sandbox")} sub={t("app.tool_sandbox_sub")} />
              <Tool
                to="/learn"
                icon="bolt"
                title={t("app.tool_learn")}
                sub={t("app.tool_learn_sub")}
                lock={!ent.has("data_lab") ? t("app.tool_learn_lock") : null}
              />
              <Tool
                to="/simulation"
                icon="play"
                title={t("app.tool_robot")}
                sub={t("app.tool_robot_sub")}
                lock={!ent.has("robot_lab") ? t("app.tool_robot_lock") : null}
              />
              <Tool to="/projects" icon="folder" title={t("app.tool_projects")} sub={t("app.tool_projects_sub")} />
            </ul>
          </Panel>
        </div>
      </div>
    </>
  );
}

function UpNext({ upNext, mine }) {
  const { t, n } = useLang();
  if (mine.length === 0) {
    return (
      <section className="st-next">
        <div className="st-next-text">
          <div className="st-next-kicker">{t("app.start_here")}</div>
          <div className="st-next-title">{t("app.choose_first")}</div>
          <div className="st-next-sub">{t("app.choose_first_sub")}</div>
        </div>
        <Button variant="primary" to="/courses" style={{ minHeight: 44 }}>{t("app.browse_courses")}</Button>
      </section>
    );
  }
  if (!upNext) {
    const allDone = mine.every((c) => c.pct === 100);
    return (
      <section className="st-next">
        <div className="st-next-text">
          <div className="st-next-kicker">{allDone ? t("app.all_caught_up") : t("app.up_next")}</div>
          <div className="st-next-title">
            {allDone ? t("app.finished_all") : t("app.next_locked")}
          </div>
          <div className="st-next-sub">
            {allDone ? t("app.pick_new") : t("app.open_course_unlock")}
          </div>
        </div>
        <Button variant="primary" to="/courses" style={{ minHeight: 44 }}>{allDone ? t("app.find_course") : t("app.see_your_courses")}</Button>
      </section>
    );
  }
  const { task, module, course } = upNext;
  const type = MODULE_TYPES[module.module_type] ? t(`app.mt_${module.module_type}`) : "";
  return (
    <section className="st-next">
      <div className="st-next-text">
        <div className="st-next-kicker">{t("app.up_next_in", { course: course.title })}</div>
        <div className="st-next-title">{task.title}</div>
        <div className="st-next-sub">
          {module.title}
          {type ? `, ${type}` : ""}
          {task.points_value ? `. ${t("app.worth_points", { n: n(task.points_value) })}` : "."}
        </div>
      </div>
      <Button variant="primary" to={`/tasks/${task.id}`} style={{ minHeight: 44 }}>
        {t("app.start_task")} <Icon name="arrowRight" size={15} />
      </Button>
    </section>
  );
}

function BoardRow({ r, me, gap }) {
  const { t, n } = useLang();
  return (
    <li className={`st-board-row${me ? " st-board-me" : ""}${gap ? " st-board-gap" : ""}`}>
      <span className="st-board-rank">{n(r.rank)}</span>
      <span className="st-board-name">{me ? t("app.you_suffix", { name: r.name }) : r.name}</span>
      <span className="st-board-pts">{t("app.pts", { n: num(r.points, n) })}</span>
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
