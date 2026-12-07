import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";
import { supabase } from "../lib/supabase";
import { useSubscription } from "../hooks/useSubscription";
import { loadCourses, nextTask } from "../lib/studentData";
import { PageHeader, Button, Badge, EmptyState, Skeleton, Segment, SearchInput, useToast } from "../components/admin/ui";
import { Progress } from "../components/StudentBits";
import "./TeacherPages.css";
import "./StudentPages.css";

export default function CoursesPage() {
  const { user, isAdmin, isTeacher } = useAuth();
  const { isFree } = useSubscription(user?.id);
  const isStudent = !isAdmin && !isTeacher;
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [view, setView] = useState(null); // "mine" | "all"
  const [query, setQuery] = useState("");
  const [busy, setBusy] = useState(null);
  const [toast, showToast] = useToast();

  useEffect(() => {
    if (!user?.id) return;
    let cancelled = false;
    loadCourses(user.id).then((d) => {
      if (cancelled) return;
      if (d.error) setError(d.error.message);
      setData(d);
      setView((v) => v || (isStudent && d.enrolled.size > 0 ? "mine" : "all"));
    });
    return () => {
      cancelled = true;
    };
  }, [user?.id, isStudent]);

  const shown = useMemo(() => {
    if (!data) return [];
    const q = query.trim().toLowerCase();
    return data.courses
      .filter((c) => view !== "mine" || data.enrolled.has(c.id))
      .filter((c) => !q || `${c.title} ${c.description || ""}`.toLowerCase().includes(q));
  }, [data, view, query]);

  async function join(course) {
    setBusy(course.id);
    const { error: err } = await supabase
      .from("course_enrollments")
      .insert({ user_id: user.id, course_id: course.id })
      .select("id");
    setBusy(null);
    if (err) {
      showToast(`Couldn't join ${course.title}: ${err.message}`, "error");
      return;
    }
    // The course page greets them with the welcome card and the free features.
    navigate(`/courses/${course.id}?welcome=1`);
  }

  const ctx = { isStudent, isFree, passed: data?.passed || new Set() };

  return (
    <>
      <PageHeader
        title="Courses"
        description={isStudent ? "Join a course to unlock its tasks, earn points and get a certificate." : "Every course, as students see it."}
        actions={isAdmin && <Button to="/admin/courses">Manage courses</Button>}
      />

      {error && <div className="adm-notice adm-notice-danger" style={{ marginBottom: 14 }}>Couldn't load courses: {error}</div>}

      {data && (
        <div className="adm-toolbar">
          {isStudent && (
            <Segment
              label="Show"
              value={view}
              onChange={setView}
              options={[
                { value: "mine", label: "Your courses", count: data.enrolled.size },
                { value: "all", label: "All courses", count: data.courses.length },
              ]}
            />
          )}
          {data.courses.length > 6 && <SearchInput value={query} onChange={setQuery} placeholder="Search courses" label="Search courses" />}
        </div>
      )}

      {!data ? (
        <div className="st-courses">
          {[0, 1, 2].map((i) => (
            <div key={i} className="st-course">
              <Skeleton width="70%" height={18} />
              <Skeleton height={12} style={{ marginTop: 12 }} />
              <Skeleton width="80%" height={12} style={{ marginTop: 8 }} />
              <Skeleton height={34} style={{ marginTop: 24 }} />
            </div>
          ))}
        </div>
      ) : data.courses.length === 0 ? (
        <EmptyState title="No courses yet">
          {isAdmin ? "Create one from Manage courses." : "Courses appear here once your school adds them."}
        </EmptyState>
      ) : shown.length === 0 ? (
        view === "mine" && !query ? (
          <EmptyState title="You haven't joined a course" action={<Button variant="primary" onClick={() => setView("all")}>See all courses</Button>}>
            Join one to start earning points.
          </EmptyState>
        ) : (
          <EmptyState title="No courses match">Try a different search.</EmptyState>
        )
      ) : (
        <div className="st-courses">
          {shown.map((c) => {
            const enrolled = data.enrolled.has(c.id);
            const next = isStudent && enrolled ? nextTask(c, ctx) : null;
            return (
              <article key={c.id} className="st-course">
                <div className="st-course-head">
                  <Link to={`/courses/${c.id}`} className="st-course-title">{c.title}</Link>
                  {c.is_free ? <Badge tone="success">Free</Badge> : <Badge tone="neutral">Paid modules</Badge>}
                </div>
                {c.description && <p className="st-course-desc">{c.description}</p>}
                <div className="st-course-meta">
                  {c.modules.length} module{c.modules.length === 1 ? "" : "s"}, {c.total} task{c.total === 1 ? "" : "s"}
                  {c.points ? `, ${c.points.toLocaleString()} points` : ""}
                </div>

                {isStudent && enrolled && (
                  <div className="st-course-progress">
                    {c.pct === 100 ? "Completed" : `${c.done} of ${c.total} tasks done`}
                    <Progress pct={c.pct} />
                  </div>
                )}

                <div className="st-course-foot">
                  {!isStudent ? (
                    <Button to={`/courses/${c.id}`}>Open course</Button>
                  ) : enrolled ? (
                    next ? (
                      <Button variant="primary" to={`/tasks/${next.task.id}`}>{c.done ? "Continue" : "Start"}</Button>
                    ) : (
                      <Button to={`/courses/${c.id}`}>Open course</Button>
                    )
                  ) : (
                    <>
                      <Button to={`/courses/${c.id}`}>Preview</Button>
                      <Button variant="primary" onClick={() => join(c)} disabled={busy === c.id}>
                        {busy === c.id ? "Joining…" : "Join course"}
                      </Button>
                    </>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
      {toast}
    </>
  );
}
