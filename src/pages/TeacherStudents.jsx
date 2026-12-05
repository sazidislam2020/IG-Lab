import { useEffect, useMemo, useState } from "react";
import { supabase } from "../lib/supabase";
import { useAuth } from "../contexts/AuthContext";
import { PageHeader, Button, EmptyState, Skeleton, SearchInput } from "../components/admin/ui";
import { timeAgo, fullDate, displayName } from "../components/admin/format";
import { useLang } from "../i18n/LanguageContext";
import { toCSV, downloadCSV, csvName } from "../lib/csv";
import "./TeacherPages.css";

const PAGE = 25;

const SORTS = {
  points: { label: "Most points", fn: (a, b) => b.points - a.points },
  active: { label: "Recently active", fn: (a, b) => (b.lastAt || "").localeCompare(a.lastAt || "") },
  struggling: {
    label: "Needs help first",
    fn: (a, b) => (a.rate ?? 101) - (b.rate ?? 101) || b.submitted - a.submitted,
  },
  name: { label: "Name", fn: (a, b) => displayName(a).localeCompare(displayName(b)) },
};

export default function TeacherStudents() {
  const { isAdmin } = useAuth();
  const { t } = useLang();
  const [rows, setRows] = useState(null);
  const [courses, setCourses] = useState([]);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [course, setCourse] = useState("all");
  const [sort, setSort] = useState("points");
  const [page, setPage] = useState(0);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      // One query per table; RLS limits a teacher to the students in their courses.
      const [p, s, l, e] = await Promise.all([
        supabase.from("profiles").select("id, full_name, email, created_at").eq("role", "student").eq("status", "approved"),
        supabase.from("submissions").select("user_id, passed, created_at"),
        supabase.from("points_ledger").select("user_id, points"),
        supabase.from("course_enrollments").select("user_id, course_id, courses(title)"),
      ]);
      if (cancelled) return;
      const err = p.error || s.error || l.error || e.error;
      if (err) setError(err.message);

      const by = {};
      for (const st of p.data || []) {
        by[st.id] = { ...st, submitted: 0, passed: 0, points: 0, lastAt: null, courseIds: [], courseNames: [] };
      }
      for (const sub of s.data || []) {
        const r = by[sub.user_id];
        if (!r) continue;
        r.submitted += 1;
        if (sub.passed) r.passed += 1;
        if (!r.lastAt || sub.created_at > r.lastAt) r.lastAt = sub.created_at;
      }
      for (const pt of l.data || []) if (by[pt.user_id]) by[pt.user_id].points += Number(pt.points) || 0;
      const courseMap = {};
      for (const en of e.data || []) {
        courseMap[en.course_id] = en.courses?.title || "Course";
        const r = by[en.user_id];
        if (!r) continue;
        r.courseIds.push(en.course_id);
        r.courseNames.push(en.courses?.title || "Course");
      }
      const list = Object.values(by).map((r) => ({
        ...r,
        rate: r.submitted ? Math.round((r.passed / r.submitted) * 100) : null,
      }));
      setCourses(Object.entries(courseMap).map(([id, title]) => ({ id, title })).sort((a, b) => a.title.localeCompare(b.title)));
      setRows(list);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const shown = useMemo(() => {
    if (!rows) return [];
    const q = query.trim().toLowerCase();
    return rows
      .filter((r) => course === "all" || r.courseIds.includes(course))
      .filter((r) => !q || `${r.full_name || ""} ${r.email || ""}`.toLowerCase().includes(q))
      .sort(SORTS[sort].fn);
  }, [rows, query, course, sort]);

  useEffect(() => setPage(0), [query, course, sort]);
  const pageRows = shown.slice(page * PAGE, page * PAGE + PAGE);

  // Exports every row that matches the current search, course and sort
  // (all pages, not only the one on screen).
  function exportCSV() {
    const courseName = course === "all" ? "" : courses.find((c) => c.id === course)?.title || "";
    const csv = toCSV(shown, [
      { label: t("school.tp_csv_student"), value: (r) => displayName(r) },
      { label: t("school.tp_csv_email"), value: (r) => r.email || "" },
      { label: t("school.tp_csv_course"), value: (r) => r.courseNames.join("; ") },
      { label: t("school.tp_csv_passed"), value: (r) => r.passed },
      { label: t("school.tp_csv_submitted"), value: (r) => r.submitted },
      { label: t("school.tp_csv_points"), value: (r) => r.points },
      { label: t("school.tp_csv_last"), value: (r) => (r.lastAt ? new Date(r.lastAt).toLocaleString() : "") },
    ]);
    downloadCSV(csvName(`students ${courseName}`), csv);
  }
  const pages = Math.max(1, Math.ceil(shown.length / PAGE));

  return (
    <>
      <PageHeader
        title="Students"
        description={isAdmin ? "Every approved student, with their progress." : "Students enrolled in the courses you teach, with their progress."}
        actions={
          <Button onClick={exportCSV} disabled={!shown.length} title={shown.length ? undefined : t("school.tp_csv_none")}>
            {t("common.download_csv")}
          </Button>
        }
      />

      {error && <div className="adm-notice adm-notice-danger" style={{ marginBottom: 14 }}>Some data could not be loaded: {error}</div>}

      <div className="adm-toolbar">
        <SearchInput value={query} onChange={setQuery} placeholder="Search students" label="Search students" />
        {courses.length > 1 && (
          <select className="adm-select tv-filter" value={course} onChange={(e) => setCourse(e.target.value)} aria-label="Course">
            <option value="all">All courses</option>
            {courses.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}
          </select>
        )}
        <select className="adm-select tv-filter" value={sort} onChange={(e) => setSort(e.target.value)} aria-label="Sort by">
          {Object.entries(SORTS).map(([k, v]) => <option key={k} value={k}>Sort: {v.label}</option>)}
        </select>
      </div>

      {!rows ? (
        <div className="adm-table-wrap" style={{ padding: 16 }}>
          {[0, 1, 2, 3].map((i) => <Skeleton key={i} height={36} style={{ marginBottom: i < 3 ? 12 : 0 }} />)}
        </div>
      ) : rows.length === 0 ? (
        <EmptyState title="No students yet">
          {isAdmin
            ? "Approved students appear here."
            : "Students appear here once you're assigned to a course and they enroll in it."}
        </EmptyState>
      ) : (
        <div className="adm-table-wrap">
          <table className="adm-table">
            <thead>
              <tr>
                <th>Student</th>
                <th>Course</th>
                <th>Passed</th>
                <th>Points</th>
                <th>Last submission</th>
                <th className="adm-cell-right"><span className="sr-only">Actions</span></th>
              </tr>
            </thead>
            <tbody>
              {pageRows.map((r) => (
                <tr key={r.id}>
                  <td className="adm-cell-primary">
                    <div className="adm-person">
                      <span className="adm-avatar" aria-hidden="true">{displayName(r).charAt(0).toUpperCase()}</span>
                      <div className="adm-person-text">
                        <div className="adm-person-name">{displayName(r)}</div>
                        <div className="adm-person-sub">{r.email}</div>
                      </div>
                    </div>
                  </td>
                  <td data-label="Course" className="tv-courses">{r.courseNames.length ? r.courseNames.join(", ") : <span className="adm-cell-muted">Not enrolled</span>}</td>
                  <td data-label="Passed">
                    {r.submitted ? (
                      <span className="tv-rate">
                        <span className="tv-rate-bar" aria-hidden="true">
                          <span style={{ width: `${r.rate}%` }} className={r.rate < 50 ? "tv-rate-low" : ""} />
                        </span>
                        {r.passed} of {r.submitted}
                      </span>
                    ) : (
                      <span className="adm-cell-muted">No work yet</span>
                    )}
                  </td>
                  <td data-label="Points" className="tv-num">{r.points.toLocaleString()}</td>
                  <td data-label="Last submission" className="adm-cell-muted" title={fullDate(r.lastAt)}>{r.lastAt ? timeAgo(r.lastAt) : "–"}</td>
                  <td className="adm-cell-right">
                    {r.submitted > 0 && (
                      <Button variant="ghost" to={`/teacher/review?show=all&student=${r.id}`}>View work</Button>
                    )}
                  </td>
                </tr>
              ))}
              {shown.length === 0 && (
                <tr>
                  <td colSpan={6} className="adm-cell-muted" style={{ textAlign: "center", padding: 24 }}>No students match.</td>
                </tr>
              )}
            </tbody>
          </table>
          <div className="adm-table-foot">
            <span>{shown.length} student{shown.length === 1 ? "" : "s"}</span>
            {pages > 1 && (
              <span className="tv-pager">
                <Button variant="ghost" onClick={() => setPage((p) => p - 1)} disabled={page === 0}>Previous</Button>
                <span>Page {page + 1} of {pages}</span>
                <Button variant="ghost" onClick={() => setPage((p) => p + 1)} disabled={page >= pages - 1}>Next</Button>
              </span>
            )}
          </div>
        </div>
      )}
    </>
  );
}
