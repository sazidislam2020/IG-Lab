import { useEffect, useMemo, useState } from "react";
import { useAuth } from "../contexts/AuthContext";
import { supabase } from "../lib/supabase";
import { PageHeader, Button, EmptyState, Skeleton, SearchInput } from "../components/admin/ui";
import Icon from "../components/Icon";
import "./TeacherPages.css";
import "./StudentPages.css";

const STEP = 50;

export default function Leaderboard() {
  const { user, isAdmin, isTeacher } = useAuth();
  const isStudent = !isAdmin && !isTeacher;
  const [rows, setRows] = useState(null);
  const [error, setError] = useState("");
  const [limit, setLimit] = useState(STEP);
  const [query, setQuery] = useState("");

  useEffect(() => {
    let cancelled = false;
    // Server-side totals: names and points without exposing emails or raw ledger rows.
    supabase.rpc("get_leaderboard", { p_limit: 1000 }).then(({ data, error: err }) => {
      if (cancelled) return;
      if (err) setError(err.message);
      setRows(
        (data || []).map((r, i) => ({
          id: r.user_id,
          name: r.display_name || "Student",
          points: Number(r.total_points),
          passed: Number(r.tasks_passed),
          rank: i + 1,
        }))
      );
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const me = rows?.find((r) => r.id === user?.id);
  const filtered = useMemo(() => {
    if (!rows) return [];
    const q = query.trim().toLowerCase();
    return q ? rows.filter((r) => r.name.toLowerCase().includes(q)) : rows;
  }, [rows, query]);

  const podium = !query && rows ? rows.slice(0, 3).filter((r) => r.points > 0) : [];
  const list = filtered.slice(0, limit);

  return (
    <>
      <PageHeader title="Leaderboard" description="Points from every course. Pass tasks to climb." />

      {error && <div className="adm-notice adm-notice-danger" style={{ marginBottom: 14 }}>Couldn't load the leaderboard: {error}</div>}

      {!rows ? (
        <>
          <div className="st-podium">
            {[0, 1, 2].map((i) => (
              <div key={i} className="st-podium-card">
                <Skeleton width={70} height={12} />
                <Skeleton width="60%" height={16} style={{ marginTop: 10 }} />
                <Skeleton width={60} height={24} style={{ marginTop: 8 }} />
              </div>
            ))}
          </div>
          <Skeleton height={200} />
        </>
      ) : rows.length === 0 ? (
        <EmptyState title="Nobody on the board yet">Points appear here as soon as students pass tasks.</EmptyState>
      ) : (
        <>
          {isStudent && (
            <div className="st-plan">
              <span>
                {me && me.points > 0 ? (
                  <>
                    <strong>You're #{me.rank} of {rows.length}</strong> with {me.points.toLocaleString()} points.
                    {me.rank > 1 && ` ${(rows[me.rank - 2].points - me.points + 1).toLocaleString()} more to pass ${rows[me.rank - 2].name}.`}
                  </>
                ) : (
                  <>
                    <strong>You're not on the board yet.</strong> Pass your first task to get points.
                  </>
                )}
              </span>
            </div>
          )}

          {podium.length > 0 && (
            <div className="st-podium">
              {podium.map((r) => (
                <div key={r.id} className={`st-podium-card st-podium-card-${r.rank}`}>
                  <div className="st-podium-place">
                    <span className={`st-medal st-medal-${r.rank}`} aria-hidden="true"><Icon name="award" size={17} /></span>
                    {["First", "Second", "Third"][r.rank - 1]}
                  </div>
                  <div className="st-podium-name">{r.name}{r.id === user?.id ? " (you)" : ""}</div>
                  <div className="st-podium-pts">{r.points.toLocaleString()}</div>
                  <div className="st-podium-sub">points, {r.passed} task{r.passed === 1 ? "" : "s"} passed</div>
                </div>
              ))}
            </div>
          )}

          <div className="adm-toolbar">
            <SearchInput value={query} onChange={(v) => { setQuery(v); setLimit(STEP); }} placeholder="Find a student" label="Find a student" />
          </div>

          <div className="adm-table-wrap">
            <table className="adm-table st-board-table">
              <thead>
                <tr>
                  <th style={{ width: 60 }}>Rank</th>
                  <th>Student</th>
                  <th className="adm-cell-right st-col-tasks">Tasks passed</th>
                  <th className="adm-cell-right">Points</th>
                </tr>
              </thead>
              <tbody>
                {list.map((r) => {
                  const mine = r.id === user?.id;
                  return (
                    <tr key={r.id} className={mine ? "st-row-me" : ""} aria-current={mine ? "true" : undefined}>
                      <td className="tv-num">{r.rank}</td>
                      <td className="adm-cell-primary">
                        <span className="adm-person-name">{r.name}{mine ? " (you)" : ""}</span>
                      </td>
                      <td data-label="Tasks passed" className="adm-cell-right st-col-tasks">{r.passed}</td>
                      <td data-label="Points" className="adm-cell-right tv-num">{r.points.toLocaleString()}</td>
                    </tr>
                  );
                })}
                {filtered.length === 0 && (
                  <tr>
                    <td colSpan={4} className="adm-cell-muted" style={{ textAlign: "center", padding: 24 }}>No student matches.</td>
                  </tr>
                )}
              </tbody>
            </table>
            <div className="adm-table-foot">
              <span>{filtered.length} student{filtered.length === 1 ? "" : "s"}</span>
              {filtered.length > limit && (
                <Button variant="ghost" onClick={() => setLimit((l) => l + STEP)}>Show more</Button>
              )}
            </div>
          </div>
        </>
      )}
    </>
  );
}
