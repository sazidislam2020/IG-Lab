import { MARK } from "./logoParts";
import "./logo.css";

// Diagonal sparkle rays around the spark, shown once in the intro.
const RAYS = [[1, 1], [-1, 1], [1, -1], [-1, -1]].map(([dx, dy]) => {
  const [cx, cy] = MARK.sparkCenter;
  return { x1: cx + dx * 8, y1: cy + dy * 8, x2: cx + dx * 13, y2: cy + dy * 13 };
});

/**
 * The Ignite Lab mark (robot head with a spark antenna).
 * - size: pixel size (square).
 * - motion: "none" (static), "intro" (plays once), "loop" (endless loading
 *   loop) or "loader" (intro, then the loop).
 * Ink parts use currentColor, so the mark follows the text colour of the
 * theme; the spark uses --ig-accent (brand orange by default).
 */
export default function LogoMark({ size = 32, motion = "none", title, className = "", style }) {
  const { head, eyes, antenna, spark, stroke } = MARK;
  const cls = `ig-mark${motion !== "none" ? ` ig-mark--${motion}` : ""}${className ? ` ${className}` : ""}`;
  return (
    <svg
      className={cls}
      width={size}
      height={size}
      viewBox={MARK.viewBox}
      style={style}
      role={title ? "img" : undefined}
      aria-label={title || undefined}
      aria-hidden={title ? undefined : true}
      focusable="false"
    >
      <rect className="ig-head" pathLength="100" x={head.x} y={head.y} width={head.width} height={head.height} rx={head.rx} strokeWidth={stroke} />
      <line className="ig-ant" pathLength="100" x1={antenna.x1} y1={antenna.y1} x2={antenna.x2} y2={antenna.y2} strokeWidth={stroke} />
      <g className="ig-eyes">
        {eyes.map((e) => <circle key={e.cx} className="ig-eye" cx={e.cx} cy={e.cy} r={e.r} />)}
      </g>
      {motion !== "none" && motion !== "loop" && (
        <g className="ig-rays">
          {RAYS.map((r, i) => <line key={i} {...r} />)}
        </g>
      )}
      <path className="ig-spark" d={spark} />
    </svg>
  );
}
