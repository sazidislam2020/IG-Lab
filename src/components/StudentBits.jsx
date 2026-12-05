// Small pieces shared by the student pages. Styles live in StudentPages.css.
import { Badge } from "./admin/ui";

/** Thin progress bar; turns green at 100%. */
export function Progress({ pct }) {
  return (
    <span className="st-bar" role="presentation">
      <span className={pct === 100 ? "st-bar-done" : ""} style={{ width: `${pct}%` }} />
    </span>
  );
}

/** A student's own submission result, in the student's words. */
export function MyResult({ sub }) {
  if (sub.passed) {
    return <Badge tone="success">{sub.points_awarded ? `Passed, +${sub.points_awarded}` : "Passed"}</Badge>;
  }
  if (sub.graded_by === "manual") return <Badge tone="danger">Not passed</Badge>;
  return <Badge tone="warn">Not passed yet</Badge>;
}
