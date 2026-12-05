import { useEffect, useState } from "react";
import { supabase } from "../lib/supabase";
import { PageHeader, Panel, Badge, EmptyState, Skeleton } from "../components/admin/ui";
import "./AdminAnalytics.css";

const MONTHS = 6;
const taka = (n) => `৳${Math.round(n).toLocaleString()}`;
const headCount = (q) => q.then(({ count, error }) => (error ? null : count || 0));

async function loadCourses() {
  const withCerts = await supabase
    .from("courses")
    .select("id, title, is_free, course_enrollments(count), certificates(count)")
    .order("created_at");
  if (!withCerts.error) return withCerts.data || [];
  // Fall back if certificates can't be embedded (older schema or policy).
  const plain = await supabase.from("courses").select("id, title, is_free, course_enrollments(count)").order("created_at");
  return plain.data || [];
}

export default function AdminAnalytics() {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [students, teachers, enrollments, submissions, passed, board, payments, courses] = await Promise.all([
          headCount(supabase.from("profiles").select("id", { count: "exact", head: true }).eq("role", "student").eq("status", "approved")),
          headCount(supabase.from("profiles").select("id", { count: "exact", head: true }).eq("role", "teacher").eq("status", "approved")),
          headCount(supabase.from("course_enrollments").select("id", { count: "exact", head: true })),
          headCount(supabase.from("submissions").select("id", { count: "exact", head: true })),
          headCount(supabase.from("submissions").select("id", { count: "exact", head: true }).eq("passed", true)),
          // Server-side totals per student; avoids downloading every points_ledger row.
          supabase.rpc("get_leaderboard", { p_limit: 1000 }).then(({ data: d }) => d || []),
          supabase.from("payments").select("amount, paid_at, created_at").eq("status", "completed").eq("currency", "BDT").then(({ data: d }) => d || []),
          loadCourses(),
        ]);
        if (cancelled) return;
        setData({ students, teachers, enrollments, submissions, passed, board, payments, courses });
      } catch (e) {
        if (!cancelled) setError(e.message || String(e));
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  if (error) {
    return (
      <>
        <PageHeader title="Analytics" />
        <div className="adm-notice adm-notice-danger">Could not load analytics: {error}</div>
      </>
    );
  }

  return (
    <>
      <PageHeader title="Analytics" description="How students are moving through courses, and what the platform has earned." />
      {data ? <Report {...data} /> : <ReportSkeleton />}
    </>
  );
}

function ReportSkeleton() {
  return (
    <>
      <div className="an-kpis">
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <div key={i} className="an-kpi">
            <Skeleton width={70} height={26} />
            <Skeleton width={90} height={12} style={{ marginTop: 10 }} />
          </div>
        ))}
      </div>
      <div className="adm-table-wrap" style={{ padding: 16 }}>
        <Skeleton height={160} />
      </div>
    </>
  );
}

function Report({ students, teachers, enrollments, submissions, passed, board, payments, courses }) {
  const passRate = submissions ? Math.round((passed / submissions) * 100) : null;
  const points = board.reduce((s, r) => s + Number(r.total_points || 0), 0);
  const revenue = payments.reduce((s, p) => s + (Number(p.amount) || 0), 0);
  const fmt = (n) => (n === null ? "–" : n.toLocaleString());

  const kpis = [
    { value: fmt(students), label: "Active students" },
    { value: fmt(teachers), label: "Teachers" },
    { value: fmt(enrollments), label: "Course enrollments" },
    { value: fmt(submissions), label: "Submissions", sub: passRate === null ? null : `${passRate}% passed` },
    { value: points.toLocaleString(), label: "Points earned" },
    { value: taka(revenue), label: "Revenue", sub: `${payments.length} payment${payments.length === 1 ? "" : "s"}` },
  ];

  return (
    <>
      <div className="an-kpis">
        {kpis.map((k) => (
          <div key={k.label} className="an-kpi">
            <div className="an-kpi-value">{k.value}</div>
            <div className="an-kpi-label">{k.label}</div>
            {k.sub && <div className="an-kpi-sub">{k.sub}</div>}
          </div>
        ))}
      </div>

      <CoursesPanel courses={courses} />

      <div className="an-grid">
        <RevenuePanel payments={payments} />
        <TopStudents board={board} />
      </div>
    </>
  );
}

function CoursesPanel({ courses }) {
  const rows = courses
    .map((c) => ({
      ...c,
      enrolled: c.course_enrollments?.[0]?.count || 0,
      certs: c.certificates ? c.certificates[0]?.count || 0 : null,
    }))
    .sort((a, b) => b.enrolled - a.enrolled);
  const max = Math.max(1, ...rows.map((r) => r.enrolled));
  const hasCerts = rows.some((r) => r.certs !== null);

  return (
    <Panel title="Courses" bodyClassName="an-flush" className="an-section">
      {rows.length === 0 ? (
        <EmptyState title="No courses yet" />
      ) : (
        <table className="adm-table">
          <thead>
            <tr>
              <th>Course</th>
              <th>Access</th>
              <th className="an-col-bar">Students</th>
              {hasCerts && <th className="adm-cell-right">Certificates</th>}
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id}>
                <td className="adm-cell-primary"><span className="adm-person-name">{r.title}</span></td>
                <td data-label="Access">{r.is_free ? <Badge tone="success">Free</Badge> : <Badge tone="warn">Subscription</Badge>}</td>
                <td data-label="Students" className="an-col-bar">
                  <span className="an-bar-cell">
                    <span className="an-bar" aria-hidden="true">
                      <span className="an-bar-fill" style={{ width: `${(r.enrolled / max) * 100}%` }} />
                    </span>
                    <span className="an-num">{r.enrolled}</span>
                  </span>
                </td>
                {hasCerts && (
                  <td data-label="Certificates" className="adm-cell-right an-num">
                    {r.certs ?? "–"}
                    {r.certs !== null && r.enrolled > 0 && (
                      <span className="adm-cell-muted"> ({Math.round((r.certs / r.enrolled) * 100)}%)</span>
                    )}
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </Panel>
  );
}

function RevenuePanel({ payments }) {
  const now = new Date();
  const months = Array.from({ length: MONTHS }, (_, i) => {
    const d = new Date(now.getFullYear(), now.getMonth() - (MONTHS - 1 - i), 1);
    return { key: `${d.getFullYear()}-${d.getMonth()}`, label: d.toLocaleString(undefined, { month: "short" }), total: 0 };
  });
  const byKey = Object.fromEntries(months.map((m) => [m.key, m]));
  for (const p of payments) {
    const d = new Date(p.paid_at || p.created_at);
    const m = byKey[`${d.getFullYear()}-${d.getMonth()}`];
    if (m) m.total += Number(p.amount) || 0;
  }
  const max = Math.max(0, ...months.map((m) => m.total));
  const sum = months.reduce((s, m) => s + m.total, 0);

  return (
    <Panel title={`Revenue, last ${MONTHS} months`} className="an-section">
      {max === 0 ? (
        <div className="an-quiet">No completed payments in the last {MONTHS} months.</div>
      ) : (
        <>
          <div className="an-total">{taka(sum)}</div>
          <div className="an-months" role="img" aria-label={months.map((m) => `${m.label}: ${taka(m.total)}`).join(", ")}>
            {months.map((m) => (
              <div key={m.key} className="an-month" title={`${m.label}: ${taka(m.total)}`}>
                <div className="an-month-track">
                  <div className="an-month-fill" style={{ height: `${(m.total / max) * 100}%` }} />
                </div>
                <div className="an-month-label">{m.label}</div>
              </div>
            ))}
          </div>
        </>
      )}
      <p className="adm-help">Completed payments only. Until a real payment gateway is connected, these include demo checkouts.</p>
    </Panel>
  );
}

function TopStudents({ board }) {
  const top = board.filter((r) => Number(r.total_points) > 0).slice(0, 5);
  return (
    <Panel title="Top students" className="an-section" bodyClassName="an-flush">
      {top.length === 0 ? (
        <div className="an-quiet" style={{ padding: 18 }}>No points earned yet.</div>
      ) : (
        <ol className="an-top">
          {top.map((r, i) => (
            <li key={r.user_id} className="an-top-row">
              <span className="an-rank">{i + 1}</span>
              <span className="an-top-name">{r.display_name}</span>
              <span className="an-top-meta">{Number(r.tasks_passed)} tasks</span>
              <span className="an-num an-top-points">{Number(r.total_points).toLocaleString()} pts</span>
            </li>
          ))}
        </ol>
      )}
    </Panel>
  );
}
