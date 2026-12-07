// A course's own small landing page, open to everyone: /course/<id>. Signed out, Enroll goes to sign-in and comes
// back here with ?enroll=1; signed in, it enrolls and opens the student course page with the welcome celebration.
// Staff can open draft (unpublished) pages to check them.
import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";
import { useLang } from "../i18n/LanguageContext";
import { supabase } from "../lib/supabase";
import { loadCoursePage, loadPublicCourses } from "../lib/coursePages";
import LandingHeader from "../components/landing/LandingHeader";
import { CourseHeader, CourseItems, Outcomes, TeacherCard, WeekOutline } from "../components/course/CourseBits";
import Icon from "../components/Icon";
import "../components/landing/landing.css";
import "../components/course/course.css";

/** For staff opening a draft: the page fields plus a module outline, read straight from the tables. */
async function loadDraft(id) {
  const [{ page }, { data: mods }] = await Promise.all([
    loadCoursePage(id),
    supabase.from("course_modules").select("id, title, module_type, is_free, module_order, description, points_value, module_tasks(id)").eq("course_id", id).order("module_order"),
  ]);
  if (!page) return null;
  return { ...page, modules: (mods || []).map((m) => ({ ...m, tasks: m.module_tasks?.length || 0 })) };
}

export default function CoursePublic() {
  const { courseId } = useParams();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { user, loading: authLoading, isAdmin, isTeacher } = useAuth();
  const { t } = useLang();
  const [course, setCourse] = useState(undefined); // undefined loading, null missing
  const [enrolled, setEnrolled] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const autoTried = useRef(false);
  const isStudent = user && !isAdmin && !isTeacher;

  useEffect(() => {
    if (authLoading) return undefined;
    let live = true;
    setCourse(undefined);
    (async () => {
      const { courses } = await loadPublicCourses(courseId);
      let c = courses[0] || null;
      if (!c && user) c = await loadDraft(courseId); // signed-in readers (staff) may see drafts
      if (!live) return;
      setCourse(c);
      if (c && user) {
        const { data } = await supabase.from("course_enrollments").select("id").eq("user_id", user.id).eq("course_id", courseId).maybeSingle();
        if (live) setEnrolled(!!data);
      }
    })();
    return () => { live = false; };
  }, [courseId, user, authLoading]);

  useEffect(() => {
    if (course?.title) document.title = `${course.title} · Ignite Lab`;
  }, [course?.title]);

  async function enroll() {
    if (!user) {
      navigate(`/login?next=${encodeURIComponent(`/course/${courseId}?enroll=1`)}`);
      return;
    }
    if (enrolled || !isStudent) { navigate(`/courses/${courseId}`); return; }
    setBusy(true);
    setError("");
    const { error: err } = await supabase.from("course_enrollments").insert({ user_id: user.id, course_id: courseId }).select("id");
    setBusy(false);
    // Already enrolled (unique key) counts as success.
    if (err && err.code !== "23505") { setError(err.message); return; }
    navigate(`/courses/${courseId}?welcome=1`);
  }

  // Back from sign-in with ?enroll=1: finish the enrollment they asked for.
  useEffect(() => {
    if (autoTried.current || !course || !user || params.get("enroll") !== "1") return;
    autoTried.current = true;
    if (isStudent && !enrolled) enroll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [course, user, enrolled, isStudent]);

  const page = course || null;
  const freeStart = course && !course.is_free;

  return (
    <div className="ln">
      <LandingHeader />
      <main id="main" className="cr-page">
        {course === undefined && (
          <div className="cr-center" role="status"><span className="cr-spinner" aria-hidden="true" />{t("course.loading")}</div>
        )}

        {course === null && (
          <div className="cr-center">
            <p>{t("course.not_found")}</p>
            <Link to="/" className="cr-btn">{t("course.back_home")}</Link>
          </div>
        )}

        {course && (
          <>
            <CourseHeader
              course={course}
              page={page}
              enrolled={enrolled}
              actions={
                <>
                  {enrolled || (user && !isStudent) ? (
                    <Link to={`/courses/${courseId}`} className="cr-btn">{t("course.go_to_course")} <Icon name="arrowRight" size={16} /></Link>
                  ) : (
                    <button type="button" className="cr-btn" onClick={enroll} disabled={busy}>
                      {busy ? t("course.enrolling") : course.is_free || freeStart ? t("course.enroll_free") : t("course.enroll")}
                    </button>
                  )}
                  {page.book_url && <Link to={`/learn?book=${courseId}`} className="cr-btn cr-btn-ghost"><Icon name="book" size={16} /> {t("course.item_book")}</Link>}
                  {!user && <p className="cr-note">{t("course.sign_in_to_enroll")}</p>}
                  {error && <p className="cr-note" role="alert" style={{ color: "var(--danger)" }}>{error}</p>}
                </>
              }
            />
            <div className="cr-cols">
              <div className="cr-col">
                <Outcomes outcomes={page.outcomes} />
                <WeekOutline course={course} />
              </div>
              <div className="cr-col">
                <CourseItems course={course} page={page} member={false} />
                <TeacherCard card={page.teacher_card} />
              </div>
            </div>
          </>
        )}
      </main>
    </div>
  );
}
