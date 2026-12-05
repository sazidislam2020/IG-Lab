import { useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";
import { supabase } from "../lib/supabase";
import { PageHeader, Button, Badge, EmptyState, Skeleton, Segment, SearchInput, Dialog, useToast } from "../components/admin/ui";
import { timeAgo, fullDate, displayName, refreshAdminCounts } from "../components/admin/format";
import { ResultBadge } from "./TeacherDashboard";
import "./TeacherPages.css";

const PAGE = 30;
const NOT_SAVED = "Nothing was saved. You may only grade work from students in your own courses.";

const VIEWS = {
  needs: { label: "Needs review", apply: (q) => q.eq("passed", false).eq("graded_by", "auto") },
  all: { label: "All", apply: (q) => q },
  passed: { label: "Passed", apply: (q) => q.eq("passed", true) },
  failed: { label: "Not passed", apply: (q) => q.eq("passed", false) },
};

const LIST_FIELDS = (inner) =>
  `id, user_id, passed, graded_by, created_at, points_awarded,
   profiles!submissions_user_id_fkey(full_name, email),
   tasks!submissions_task_id_fkey${inner ? "!inner" : ""}(
     id, title, language, points_value,
     levels!tasks_level_id_fkey${inner ? "!inner" : ""}(course_id, courses!levels_course_id_fkey(title))
   )`;

const courseOf = (s) => s.tasks?.levels?.courses?.title || "";

export default function SubmissionReview() {
  const { profile, isAdmin } = useAuth();
  const [params, setParams] = useSearchParams();
  const view = VIEWS[params.get("show")] ? params.get("show") : "needs";
  const student = params.get("student") || "";
  const course = params.get("course") || "";
  const openId = params.get("open");

  const [rows, setRows] = useState(null);
  const [more, setMore] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [counts, setCounts] = useState({});
  const [courses, setCourses] = useState([]);
  const [studentName, setStudentName] = useState("");
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [toastNode, toast] = useToast();

  const setParam = (patch) => {
    const next = new URLSearchParams(params);
    Object.entries(patch).forEach(([k, v]) => (v ? next.set(k, v) : next.delete(k)));
    setParams(next, { replace: !("show" in patch || "course" in patch) });
  };

  // Filters shared by the list and the tab counts. A course filter needs
  // inner joins through the task's level so non-matching rows drop out.
  const buildQuery = useCallback(
    (v, head) => {
      const fields = head
        ? course
          ? "id, tasks!submissions_task_id_fkey!inner(levels!tasks_level_id_fkey!inner(course_id))"
          : "id"
        : LIST_FIELDS(!!course);
      let q = supabase.from("submissions").select(fields, head ? { count: "exact", head: true } : undefined);
      q = VIEWS[v].apply(q);
      if (student) q = q.eq("user_id", student);
      if (course) q = q.eq("tasks.levels.course_id", course);
      return q;
    },
    [student, course]
  );

  const fetchPage = useCallback(
    async (from) => {
      const q = buildQuery(view, false).order("created_at", { ascending: false }).range(from, from + PAGE - 1);
      const { data, error: err } = await q;
      if (err) {
        setError(err.message);
        return [];
      }
      setError("");
      setMore((data || []).length === PAGE);
      return data || [];
    },
    [buildQuery, view]
  );

  const loadCounts = useCallback(async () => {
    const entries = await Promise.all(
      Object.keys(VIEWS).map((v) => buildQuery(v, true).then(({ count }) => [v, count ?? 0]))
    );
    setCounts(Object.fromEntries(entries));
  }, [buildQuery]);

  useEffect(() => {
    let cancelled = false;
    setRows(null);
    fetchPage(0).then((r) => !cancelled && setRows(r));
    return () => {
      cancelled = true;
    };
  }, [fetchPage]);

  useEffect(() => { loadCounts(); }, [loadCounts]);

  // Course filter options: a teacher's own courses; every course for admins.
  useEffect(() => {
    if (!profile?.id) return;
    const q = isAdmin
      ? supabase.from("courses").select("id, title").order("title").then(({ data }) => data || [])
      : supabase.from("course_teachers").select("courses(id, title)").eq("teacher_id", profile.id)
          .then(({ data }) => (data || []).map((r) => r.courses).filter(Boolean));
    q.then(setCourses);
  }, [profile?.id, isAdmin]);

  useEffect(() => {
    if (!student) return setStudentName("");
    supabase.from("profiles").select("full_name, email").eq("id", student).maybeSingle()
      .then(({ data }) => setStudentName(data ? displayName(data) : "this student"));
  }, [student]);

  async function loadMore() {
    setLoadingMore(true);
    const next = await fetchPage(rows.length);
    setRows((prev) => [...prev, ...next]);
    setLoadingMore(false);
  }

  const shown = useMemo(() => {
    if (!rows) return [];
    const q = query.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter((s) =>
      [s.tasks?.title, s.profiles?.full_name, s.profiles?.email, courseOf(s)].filter(Boolean).some((t) => t.toLowerCase().includes(q))
    );
  }, [rows, query]);

  // After a grade: update the row, or drop it from "Needs review" and move on.
  function onGraded(updated) {
    const leaves = view === "needs" || (view === "passed" && !updated.passed) || (view === "failed" && updated.passed);
    const idx = shown.findIndex((s) => s.id === updated.id);
    const nextId = leaves ? (shown[idx + 1] || shown[idx - 1])?.id : updated.id;
    setRows((prev) =>
      leaves ? prev.filter((s) => s.id !== updated.id) : prev.map((s) => (s.id === updated.id ? { ...s, ...updated } : s))
    );
    loadCounts();
    refreshAdminCounts();
    setParam({ open: leaves ? nextId || "" : updated.id });
  }

  const openIndex = shown.findIndex((s) => s.id === openId);

  return (
    <>
      <PageHeader
        title="Submissions"
        description="Every task is checked automatically when a student submits. Look over the ones that failed and pass them when the work is right."
      />

      {student && (
        <div className="tv-filter-chip">
          Showing work by <strong>{studentName || "…"}</strong>
          <button type="button" className="adm-link tv-chip-clear" onClick={() => setParam({ student: "" })}>Show everyone</button>
        </div>
      )}

      <div className="adm-toolbar">
        <Segment
          label="Show"
          value={view}
          onChange={(v) => setParam({ show: v, open: "" })}
          options={Object.entries(VIEWS).map(([v, o]) => ({ value: v, label: o.label, count: counts[v] }))}
        />
        {courses.length > 1 && (
          <select className="adm-select tv-filter" value={course} onChange={(e) => setParam({ course: e.target.value, open: "" })} aria-label="Course">
            <option value="">All courses</option>
            {courses.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}
          </select>
        )}
        <SearchInput value={query} onChange={setQuery} placeholder="Search student or task" label="Search submissions" />
      </div>

      {error && <div className="adm-notice adm-notice-danger" style={{ marginBottom: 14 }}>Could not load submissions: {error}</div>}

      {!rows ? (
        <div className="adm-table-wrap" style={{ padding: 16 }}>
          {[0, 1, 2, 3].map((i) => <Skeleton key={i} height={36} style={{ marginBottom: i < 3 ? 12 : 0 }} />)}
        </div>
      ) : rows.length === 0 ? (
        view === "needs" ? (
          <EmptyState title="You're all caught up" action={<Button onClick={() => setParam({ show: "all" })}>See all submissions</Button>}>
            No failed submissions are waiting for review.
          </EmptyState>
        ) : (
          <EmptyState title="No submissions here">Try another filter.</EmptyState>
        )
      ) : (
        <div className="adm-table-wrap">
          <table className="adm-table">
            <thead>
              <tr>
                <th>Task</th>
                <th>Student</th>
                <th>Result</th>
                <th>Submitted</th>
                <th className="adm-cell-right"><span className="sr-only">Actions</span></th>
              </tr>
            </thead>
            <tbody>
              {shown.map((s) => (
                <tr key={s.id} className={s.id === openId ? "tv-row-on" : ""}>
                  <td className="adm-cell-primary">
                    <button type="button" className="tv-title-btn" onClick={() => setParam({ open: s.id })}>{s.tasks?.title || "Task"}</button>
                    <div className="tv-row-sub">
                      {courseOf(s) && <span>{courseOf(s)}</span>}
                      {s.tasks?.language && <code className="tv-lang">{s.tasks.language}</code>}
                    </div>
                  </td>
                  <td data-label="Student">{displayName(s.profiles)}</td>
                  <td data-label="Result"><ResultBadge sub={s} /></td>
                  <td data-label="Submitted" className="adm-cell-muted" title={fullDate(s.created_at)}>{timeAgo(s.created_at)}</td>
                  <td className="adm-cell-right">
                    <Button variant={view === "needs" ? "primary" : "secondary"} onClick={() => setParam({ open: s.id })}>
                      {view === "needs" ? "Review" : "Open"}
                    </Button>
                  </td>
                </tr>
              ))}
              {shown.length === 0 && (
                <tr><td colSpan={5} className="adm-cell-muted" style={{ textAlign: "center", padding: 24 }}>Nothing loaded matches "{query}".</td></tr>
              )}
            </tbody>
          </table>
          {(more || rows.length > PAGE) && (
            <div className="adm-table-foot">
              <span>{rows.length} loaded</span>
              {more && <Button onClick={loadMore} disabled={loadingMore}>{loadingMore ? "Loading…" : "Load more"}</Button>}
            </div>
          )}
        </div>
      )}

      {openId && (
        <ReviewDialog
          id={openId}
          reviewerId={profile?.id}
          position={openIndex >= 0 ? `${openIndex + 1} of ${shown.length}` : ""}
          onPrev={openIndex > 0 ? () => setParam({ open: shown[openIndex - 1].id }) : null}
          onNext={openIndex >= 0 && openIndex < shown.length - 1 ? () => setParam({ open: shown[openIndex + 1].id }) : null}
          onClose={() => setParam({ open: "" })}
          onGraded={(u, msg) => { toast(msg); onGraded(u); }}
          onError={(msg) => toast(msg, "error")}
        />
      )}
      {toastNode}
    </>
  );
}

// ── Review dialog ────────────────────────────────────────────────────────────

function ReviewDialog({ id, reviewerId, position, onPrev, onNext, onClose, onGraded, onError }) {
  const [sub, setSub] = useState(null);
  const [loadError, setLoadError] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setSub(null);
    setLoadError("");
    supabase
      .from("submissions")
      .select(`*,
        profiles!submissions_user_id_fkey(full_name, email),
        tasks!submissions_task_id_fkey(id, title, prompt, language, points_value, expected_output,
          levels!tasks_level_id_fkey(course_id, courses!levels_course_id_fkey(title)))`)
      .eq("id", id)
      .maybeSingle()
      .then(({ data, error }) => {
        if (cancelled) return;
        if (error || !data) setLoadError(error?.message || "This submission couldn't be found, or it isn't from one of your students.");
        else {
          setSub(data);
          setNote(data.graded_by === "manual" ? data.reviewer_note || "" : "");
        }
      });
    return () => {
      cancelled = true;
    };
  }, [id]);

  async function grade(passed) {
    setBusy(true);
    const points = passed ? sub.tasks?.points_value || 0 : 0;
    const patch = {
      passed,
      points_awarded: points,
      graded_by: "manual",
      reviewed_by: reviewerId,
      reviewed_at: new Date().toISOString(),
      reviewer_note: note.trim() || (passed ? "Passed after teacher review" : "Not passed after teacher review"),
    };
    const { data, error } = await supabase.from("submissions").update(patch).eq("id", sub.id).select("id");
    if (error || !data?.length) {
      setBusy(false);
      return onError(error ? "Could not save the result: " + error.message : NOT_SAVED);
    }

    // Keep the points ledger in step: one award per passed submission.
    let ledgerErr = null;
    if (passed) {
      const { data: existing, error: readErr } = await supabase.from("points_ledger").select("id").eq("submission_id", sub.id);
      ledgerErr = readErr;
      if (!readErr && !existing?.length && points > 0) {
        ({ error: ledgerErr } = await supabase
          .from("points_ledger")
          .insert({ user_id: sub.user_id, submission_id: sub.id, points, reason: "task_passed_manual" }));
      }
    } else {
      ({ error: ledgerErr } = await supabase.from("points_ledger").delete().eq("submission_id", sub.id));
    }
    setBusy(false);

    const name = displayName(sub.profiles);
    if (ledgerErr) onError(`Result saved, but ${name}'s points could not be updated: ${ledgerErr.message}`);
    onGraded(
      { ...sub, ...patch },
      ledgerErr ? "" : passed ? `Passed. ${name} gets ${points} points.` : `Marked not passed. ${name}'s points for this task were removed.`
    );
  }

  const task = sub?.tasks || {};
  const expected = task.expected_output?.trim();

  return (
    <Dialog
      title={sub ? task.title || "Submission" : "Submission"}
      onClose={onClose}
      width={920}
      footer={
        sub && (
          <div className="tv-review-foot">
            <span className="tv-review-nav">
              <Button variant="ghost" onClick={onPrev} disabled={!onPrev || busy}>Previous</Button>
              {position && <span className="adm-cell-muted">{position}</span>}
              <Button variant="ghost" onClick={onNext} disabled={!onNext || busy}>Next</Button>
            </span>
            <span className="tv-review-actions">
              {!(sub.graded_by === "manual" && sub.passed === false) && (
                <Button variant="danger" onClick={() => grade(false)} disabled={busy}>Mark not passed</Button>
              )}
              {!sub.passed && (
                <Button variant="primary" onClick={() => grade(true)} disabled={busy}>
                  {busy ? "Saving…" : `Pass and award ${task.points_value || 0} points`}
                </Button>
              )}
            </span>
          </div>
        )
      }
    >
      {loadError ? (
        <div className="adm-notice adm-notice-danger">{loadError}</div>
      ) : !sub ? (
        <>
          <Skeleton height={18} width="50%" style={{ marginBottom: 14 }} />
          <Skeleton height={180} />
        </>
      ) : (
        <div className="tv-review">
          <div className="tv-review-meta">
            <span><strong>{displayName(sub.profiles)}</strong>{sub.profiles?.email && <span className="adm-cell-muted"> {sub.profiles.email}</span>}</span>
            {courseOf(sub) && <span>{courseOf(sub)}</span>}
            <span title={fullDate(sub.created_at)}>Submitted {timeAgo(sub.created_at)}</span>
            <ResultBadge sub={sub} />
          </div>

          {task.prompt && (
            <details className="tv-prompt">
              <summary>Task instructions</summary>
              <p>{task.prompt}</p>
            </details>
          )}

          <div className="tv-code-grid">
            <div>
              <div className="tv-code-label">Student's code <code className="tv-lang">{sub.language || task.language}</code></div>
              <pre className="tv-code">{sub.code || "(empty)"}</pre>
            </div>
            <div>
              <div className="tv-code-label">What it printed</div>
              <pre className={`tv-code ${sub.passed ? "tv-out-pass" : "tv-out-fail"}`}>{sub.output || "(no output)"}</pre>
            </div>
          </div>

          <div className="tv-check">
            {expected ? (
              <>
                <span className="tv-check-label">Automatic check:</span> the output must contain
                <code className="tv-expected">{expected}</code>
              </>
            ) : (
              <><span className="tv-check-label">Automatic check:</span> no expected output is set, so it passes if the program prints something without an error.</>
            )}
          </div>

          {sub.graded_by === "manual" && sub.reviewed_at && (
            <div className="adm-notice" style={{ color: "var(--txt-sec)" }}>
              Reviewed {timeAgo(sub.reviewed_at)}{sub.reviewer_note ? `: "${sub.reviewer_note}"` : ""}
            </div>
          )}

          <label className="adm-field tv-note">
            <span className="adm-label">Note for the record (optional)</span>
            <textarea
              className="adm-textarea"
              rows={2}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="e.g. Output was correct apart from a trailing space"
            />
          </label>
          {sub.passed && sub.graded_by !== "manual" && (
            <p className="adm-help">This passed the automatic check. You can still mark it not passed, which removes its points.</p>
          )}
          {sub.passed && sub.graded_by === "manual" && <Badge tone="success">Passed after your review</Badge>}
        </div>
      )}
    </Dialog>
  );
}
