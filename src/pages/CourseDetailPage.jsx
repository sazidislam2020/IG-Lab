import { useEffect, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";
import { supabase } from "../lib/supabase";
import { useSubscription } from "../hooks/useSubscription";
import { loadCourse, moduleState, nextTask, MODULE_TYPES } from "../lib/studentData";
import { Button, Badge, EmptyState, Skeleton, Dialog, useToast } from "../components/admin/ui";
import { Progress } from "../components/StudentBits";
import CertificateSection from "../components/design/CertificateSection";
import Icon from "../components/Icon";
import { loadCoursePage } from "../lib/coursePages";
import { useLang } from "../i18n/LanguageContext";
import { CourseHeader, CourseItems, Outcomes, TeacherCard } from "../components/course/CourseBits";
import EnrollCelebration from "../components/course/EnrollCelebration";
import "./TeacherPages.css";
import "./StudentPages.css";

export default function CourseDetailPage() {
  const { courseId } = useParams();
  const { user, profile, isAdmin, isTeacher } = useAuth();
  const { isFree, loading: subLoading } = useSubscription(user?.id);
  const isStudent = !isAdmin && !isTeacher;

  const [state, setState] = useState(null); // { course, passed } | { missing: true }
  const [error, setError] = useState("");
  const [enrolled, setEnrolled] = useState(false);
  const [certificate, setCertificate] = useState(null);
  const [certBlock, setCertBlock] = useState(null);
  const [busy, setBusy] = useState(false);
  const [confirmLeave, setConfirmLeave] = useState(false);
  const [toast, showToast] = useToast();
  const { t } = useLang();
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const [page, setPage] = useState(null); // landing-page fields: tagline, outcomes, items, cards (migration 0033)
  // "welcome": card + free features after enrolling; "card": the welcome card again from Course items.
  const [celebrate, setCelebrate] = useState(null);

  useEffect(() => {
    if (!user?.id) return;
    let cancelled = false;
    setState(null);
    (async () => {
      const [c, e, cert, block, pg] = await Promise.all([
        loadCourse(courseId, user.id),
        supabase.from("course_enrollments").select("id").eq("user_id", user.id).eq("course_id", courseId).maybeSingle(),
        supabase.from("certificates").select("*").eq("user_id", user.id).eq("course_id", courseId).maybeSingle(),
        supabase.from("certificate_blocks").select("reason").eq("user_id", user.id).eq("course_id", courseId).maybeSingle(),
        loadCoursePage(courseId),
      ]);
      if (cancelled) return;
      if (c.error) setError(c.error.message);
      setState(c.course ? { course: c.course, passed: c.passed } : { missing: true });
      setEnrolled(!!e.data);
      setCertificate(cert.data || null);
      setCertBlock(block.data || null);
      setPage(pg.page || null);
      // Sent here right after enrolling: celebrate once, then drop ?welcome from the address.
      if (e.data && params.get("welcome") === "1") setCelebrate("welcome");
    })();
    return () => {
      cancelled = true;
    };
    // params is read once per course; re-running on its change would re-open the celebration.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [courseId, user?.id]);

  async function join() {
    setBusy(true);
    const { error: err } = await supabase
      .from("course_enrollments")
      .insert({ user_id: user.id, course_id: courseId })
      .select("id");
    setBusy(false);
    if (err) return showToast(`Couldn't join: ${err.message}`, "error");
    setEnrolled(true);
    setCelebrate("welcome");
  }

  function closeCelebration() {
    setCelebrate(null);
    if (params.get("welcome")) {
      const p = new URLSearchParams(params);
      p.delete("welcome");
      setParams(p, { replace: true });
    }
  }

  async function leave() {
    setBusy(true);
    const { data, error: err } = await supabase
      .from("course_enrollments")
      .delete()
      .eq("user_id", user.id)
      .eq("course_id", courseId)
      .select("id");
    setBusy(false);
    setConfirmLeave(false);
    if (err || !data?.length) return showToast(`Couldn't leave the course${err ? `: ${err.message}` : ""}`, "error");
    setEnrolled(false);
    showToast("You left this course");
  }

  if (!state) {
    return (
      <>
        <Skeleton width={120} height={12} style={{ marginBottom: 14 }} />
        <Skeleton width="50%" height={28} />
        <Skeleton width="70%" height={14} style={{ marginTop: 10, marginBottom: 24 }} />
        {[0, 1, 2].map((i) => <Skeleton key={i} height={64} style={{ marginBottom: 12 }} />)}
      </>
    );
  }

  if (state.missing) {
    return (
      <EmptyState title="Course not found" action={<Button to="/courses">All courses</Button>}>
        {error || "It may have been removed."}
      </EmptyState>
    );
  }

  const { course, passed } = state;
  const ctx = { isStudent, isFree: subLoading ? false : isFree, passed };
  const next = isStudent && enrolled ? nextTask(course, ctx) : null;
  const paidCount = course.modules.filter((m) => m.is_free === false).length;
  const showUpsell = isStudent && !subLoading && isFree && !course.is_free && paidCount > 0;

  return (
    <>
      <Link to="/courses" className="adm-link st-back">
        <Icon name="chevronRight" size={14} style={{ transform: "rotate(180deg)" }} /> All courses
      </Link>
      <div className="cr-student-hero">
        <CourseHeader
          course={course}
          page={page}
          enrolled={isStudent && enrolled}
          actions={
            <>
              {isAdmin && <Button to={`/admin/courses?course=${course.id}`}>Edit course</Button>}
              {isAdmin && <Button to={`/course/${course.id}`}>{t("course.course_page")}</Button>}
              {isStudent && !enrolled && (
                <Button variant="primary" onClick={join} disabled={busy}>{busy ? t("course.enrolling") : t("course.enroll_free")}</Button>
              )}
              {isStudent && enrolled && next && (
                <Button variant="primary" to={`/tasks/${next.task.id}`}>{course.done ? "Continue" : t("course.start_learning")}</Button>
              )}
            </>
          }
        />
      </div>

      <div className="st-badges">
        {course.is_free ? <Badge tone="success">Free course</Badge> : paidCount > 0 && <Badge tone="neutral">{paidCount} paid module{paidCount === 1 ? "" : "s"}</Badge>}
        <Badge tone="neutral">{course.modules.length} module{course.modules.length === 1 ? "" : "s"}</Badge>
        {course.points > 0 && <Badge tone="neutral">{course.points.toLocaleString()} points</Badge>}
      </div>

      {isStudent && enrolled && course.total > 0 && (
        <div className="st-summary">
          <div className="st-summary-main">
            <div className="st-summary-num">{course.pct}%</div>
            <div className="st-summary-label">
              {course.pct === 100 ? "Course complete" : `${course.done} of ${course.total} tasks done`}
            </div>
            <Progress pct={course.pct} />
          </div>
        </div>
      )}

      {isStudent && !enrolled && (
        <div className="adm-notice" style={{ marginBottom: 18 }}>
          Join this course to track your progress and earn its certificate.
        </div>
      )}

      {showUpsell && (
        <div className="st-plan">
          <span>
            <strong>{paidCount} module{paidCount === 1 ? " needs" : "s need"} the Courses feature.</strong> The free modules are open to you now. Courses is in every plan from Starter up, or on its own.
          </span>
          <Button to="/pricing?feature=courses">See plans</Button>
        </div>
      )}

      {course.modules.length === 0 ? (
        <EmptyState title="No modules yet">
          {isAdmin ? "Add modules from Edit course." : "Check back soon: this course is still being built."}
        </EmptyState>
      ) : (
        <ol className="st-modules">
          {course.modules.map((m, i) => (
            <Module key={m.id} mod={m} index={i} state={moduleState(course, i, ctx)} passed={passed} />
          ))}
        </ol>
      )}

      {page && (page.outcomes?.length > 0 || page.book_url || page.teacher_card?.name || isStudent) && (
        <div className="cr-cols cr-student-extra">
          <div className="cr-col">
            <CourseItems course={course} page={page} member={enrolled || !isStudent}
              onOpenCard={enrolled || !isStudent ? () => setCelebrate("card") : null} />
            <Outcomes outcomes={page.outcomes} />
          </div>
          <div className="cr-col">
            <TeacherCard card={page.teacher_card} />
          </div>
        </div>
      )}

      {isStudent && course.total > 0 && (
        <div className="st-cert">
          <CertificateSection
            course={course}
            profile={profile}
            certificate={certificate}
            certBlock={certBlock}
            certDisabled={course.certificate_enabled === false}
            progress={{ pct: course.pct, doneTasks: course.done, totalTasks: course.total, isComplete: course.pct === 100 }}
          />
        </div>
      )}

      {isStudent && enrolled && (
        <div className="st-leave">
          <Button variant="ghost" className="st-danger-text" onClick={() => setConfirmLeave(true)}>Leave course</Button>
        </div>
      )}

      {confirmLeave && (
        <Dialog
          title="Leave this course?"
          onClose={() => setConfirmLeave(false)}
          footer={
            <>
              <Button onClick={() => setConfirmLeave(false)}>Stay</Button>
              <Button variant="danger" onClick={leave} disabled={busy}>{busy ? "Leaving…" : "Leave course"}</Button>
            </>
          }
        >
          <p>It will drop off your home page. The tasks you passed and the points you earned stay, and you can join again any time.</p>
        </Dialog>
      )}
      {celebrate && (
        <EnrollCelebration
          course={course}
          page={page}
          name={(profile?.full_name || "").split(" ")[0]}
          cardOnly={celebrate === "card"}
          onClose={closeCelebration}
          onStart={() => {
            closeCelebration();
            if (next) navigate(`/tasks/${next.task.id}`);
          }}
        />
      )}
      {toast}
    </>
  );
}

function Module({ mod, index, state, passed }) {
  const type = MODULE_TYPES[mod.module_type];
  const open = state.status === "open" || state.status === "done";
  const stepClass = state.status === "done" ? " st-step-done" : open ? "" : " st-step-locked";

  return (
    <li className={`st-module${open ? "" : " st-module-locked"}`}>
      <div className="st-module-head">
        <span className={`st-step${stepClass}`} aria-hidden="true">
          {state.status === "done" ? <Icon name="check" size={15} strokeWidth={3} /> : open ? index + 1 : <Icon name="lock" size={13} />}
        </span>
        <div className="st-grow">
          <div className="st-module-title">{mod.title}</div>
          <div className="st-module-sub">
            {type && <Badge tone={type.tone}>{type.label}</Badge>}
            {mod.total > 0 && <span>{mod.done} of {mod.total} tasks</span>}
            {mod.points_value > 0 && <span>{mod.points_value} points</span>}
            {state.status === "done" && <span className="st-ok">Done</span>}
            {state.reason && <span>{state.reason}</span>}
          </div>
          {mod.description && <div className="st-module-sub">{mod.description}</div>}
        </div>
        {state.status === "paid" && <Button to="/pricing?feature=courses">See plans</Button>}
        {open && mod.module_type === "live" && <Button to={`/classes?module=${mod.id}`}>Live classes</Button>}
      </div>

      {mod.tasks.length > 0 && (
        <ul className="st-tasks">
          {mod.tasks.map((t) => {
            const done = passed.has(t.id);
            const body = (
              <>
                <span className={`st-task-check${done ? " st-task-check-on" : ""}`} aria-hidden="true">
                  <Icon name="check" size={11} strokeWidth={3} />
                </span>
                <span className="st-task-title">
                  {t.title}
                  <span className="sr-only">{done ? " (passed)" : ""}</span>
                </span>
                {t.language && <span className="tv-lang">{t.language}</span>}
                {t.points_value > 0 && <span className="st-task-pts">{t.points_value} pts</span>}
              </>
            );
            return (
              <li key={t.id}>
                {open ? <Link to={`/tasks/${t.id}`} className="st-task">{body}</Link> : <div className="st-task">{body}</div>}
              </li>
            );
          })}
        </ul>
      )}
    </li>
  );
}
