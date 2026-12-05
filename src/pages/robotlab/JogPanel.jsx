import { useEffect, useRef, useState } from "react";

// Teach-pendant style jogging: hold a button to move, release to stop.
const CART = ["X", "Y", "Z", "Rx", "Ry", "Rz"];

function HoldButton({ onStart, onStop, children, label, disabled }) {
  const active = useRef(false);
  const start = (e) => {
    e.preventDefault();
    if (disabled) return;
    active.current = true;
    e.currentTarget.setPointerCapture?.(e.pointerId);
    onStart();
  };
  const stop = () => {
    if (!active.current) return;
    active.current = false;
    onStop();
  };
  return (
    <button
      type="button"
      className="rl-jogbtn"
      aria-label={label}
      disabled={disabled}
      onPointerDown={start}
      onPointerUp={stop}
      onPointerCancel={stop}
      onLostPointerCapture={stop}
      onKeyDown={(e) => { if ((e.key === "Enter" || e.key === " ") && !active.current) { e.preventDefault(); active.current = true; onStart(); } }}
      onKeyUp={(e) => { if (e.key === "Enter" || e.key === " ") stop(); }}
      onBlur={stop}
    >
      {children}
    </button>
  );
}

export default function JogPanel({ lab, snap }) {
  const [mode, setMode] = useState("joint");
  const spec = lab.spec;
  const locked = snap.estop || !!snap.fault || !!snap.program;
  useEffect(() => () => lab.jog(mode, 0, 0), [lab, mode]);

  const axes =
    mode === "joint"
      ? spec.joints.map((j, i) => ({ i, name: j.name, value: snap.q[i], unit: "deg", min: (j.min * 180) / Math.PI, max: (j.max * 180) / Math.PI }))
      : CART.map((c, i) => ({
          i,
          name: c,
          value: [snap.tool.x, snap.tool.y, snap.tool.z, snap.tool.rx, snap.tool.ry, snap.tool.rz][i],
          unit: i < 3 ? "mm" : "deg",
        })).filter((a) => !(spec.ikMode !== "full" && a.i >= 3 && mode === "world"));

  return (
    <div className="rl-stack">
      <div className="rl-seg" role="radiogroup" aria-label="Jog mode">
        {[
          ["joint", "Joint"],
          ["world", "World"],
          ["tool", "Tool"],
        ].map(([k, l]) => (
          <button key={k} role="radio" aria-checked={mode === k} className={mode === k ? "is-on" : ""} onClick={() => setMode(k)}>
            {l}
          </button>
        ))}
      </div>
      <p className="rl-help">
        {mode === "joint" && "Each button turns one motor. The tool moves however the arm's shape makes it move."}
        {mode === "world" && "Buttons move the tool along the bench axes (red X, green Y, blue Z). The controller solves the joint angles for you."}
        {mode === "tool" && "Buttons move along the tool's own axes. Z is the direction the gripper points."}
        {spec.ikMode !== "full" && mode !== "joint" && " The 5-axis arm can't take every orientation, so some rotations are blocked."}
      </p>

      <label className="rl-speed">
        <span>Speed</span>
        <input type="range" min="1" max="100" value={Math.round(snap.speed * 100)} onChange={(e) => lab.setSpeed(Number(e.target.value))} aria-label="Speed override percent" />
        <b>{Math.round(snap.speed * 100)}%</b>
      </label>

      <div className="rl-axes">
        {axes.map((a) => (
          <div key={`${mode}-${a.i}`} className="rl-axis">
            <HoldButton label={`${a.name} minus`} disabled={locked} onStart={() => lab.jog(mode, a.i, -1)} onStop={() => lab.jog(mode, a.i, 0)}>−</HoldButton>
            <div className="rl-axis-mid">
              <div className="rl-axis-top">
                <span>{a.name}</span>
                <b>{a.value.toFixed(1)} {a.unit}</b>
              </div>
              {a.min != null && (
                <div className="rl-limit" title={`Limits ${a.min.toFixed(0)} to ${a.max.toFixed(0)} deg`}>
                  <i style={{ left: `${((a.value - a.min) / (a.max - a.min)) * 100}%` }} />
                </div>
              )}
            </div>
            <HoldButton label={`${a.name} plus`} disabled={locked} onStart={() => lab.jog(mode, a.i, 1)} onStop={() => lab.jog(mode, a.i, 0)}>+</HoldButton>
          </div>
        ))}
      </div>

      <div className="rl-card">
        <div className="rl-card-head">
          <h3>Gripper</h3>
          <span className="rl-muted">{snap.grip.width.toFixed(1)} mm open, {snap.grip.force ? `gripping at ${snap.grip.force} N` : "not gripping"}</span>
        </div>
        <div className="rl-row">
          <button className="rl-btn" disabled={locked} onClick={() => lab.setGripper(true)}>Open</button>
          <button className="rl-btn" disabled={locked} onClick={() => lab.setGripper(false)}>Close</button>
        </div>
        {snap.grip.note && <p className="rl-help">{snap.grip.note}</p>}
      </div>

      <div className="rl-card">
        <div className="rl-card-head"><h3>Positions</h3></div>
        <div className="rl-row rl-wrap">
          <button className="rl-btn" disabled={locked} onClick={() => lab.moveJDeg(spec.homeDeg, "HOME")}>Home</button>
          <button className="rl-btn" disabled={locked} onClick={() => lab.moveJDeg(spec.readyDeg, "READY")}>Ready</button>
          <button className="rl-btn" onClick={() => lab.teachPoint()}>Teach point</button>
        </div>
        {snap.points.length > 0 && <p className="rl-help">Taught: {snap.points.join(", ")}. Use them in a program, e.g. MOVEL {snap.points[snap.points.length - 1]}.</p>}
      </div>

      <div className="rl-card">
        <div className="rl-card-head">
          <h3>IK solutions</h3>
          <button className="rl-btn rl-btn-small" disabled={locked || snap.busy} onClick={() => lab.showSolutions()}>Show IK solutions</button>
        </div>
        {snap.solutions.length === 0 ? (
          <p className="rl-help">Every arm shape that puts the tool exactly where it is now, drawn see-through.</p>
        ) : (
          <>
          {snap.solutions.length === 1 && (
            <p className="rl-help">Only one arm shape reaches this pose inside the joint limits. Turn {spec.ikMode === "full" ? "J4" : "J2"} a little and try again.</p>
          )}
          <ol className="rl-sols">
            {snap.solutions.map((s, i) => (
              <li key={i}>
                <code>{s.map((v) => Math.round(v)).join(", ")}</code>
                {i === 0 ? <span className="rl-muted">current</span> : <button className="rl-btn rl-btn-small" disabled={locked} onClick={() => lab.useSolution(i)}>Go</button>}
              </li>
            ))}
          </ol>
          </>
        )}
      </div>
    </div>
  );
}
