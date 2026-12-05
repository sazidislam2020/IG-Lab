import { useEffect, useRef, useState } from "react";

const DEG = 180 / Math.PI;

/** Live plot from the controller's 100 Hz log, drawn on a canvas. */
function LivePlot({ lab, joint, kind }) {
  const canvas = useRef(null);
  useEffect(() => {
    let raf;
    const draw = () => {
      raf = requestAnimationFrame(draw);
      const c = canvas.current;
      if (!c) return;
      const dpr = window.devicePixelRatio || 1;
      const w = c.clientWidth, h = c.clientHeight;
      if (c.width !== w * dpr) { c.width = w * dpr; c.height = h * dpr; }
      const ctx = c.getContext("2d");
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
      const log = lab.robot.log;
      if (log.length < 2) return;
      const spec = lab.spec;
      const series =
        kind === "position"
          ? [
              { v: log.map((s) => s.qRef[joint] * DEG), color: "#9ca3af", dash: [4, 3], name: "target" },
              { v: log.map((s) => s.q[joint] * DEG), color: "#ff6b2b", name: "actual" },
            ]
          : kind === "velocity"
            ? [{ v: log.map((s) => s.qd[joint] * DEG), color: "#22d3ee", name: "deg/s" }]
            : [
                { v: log.map((s) => s.tau[joint]), color: "#a78bfa", name: "motor" },
                { v: log.map((s) => -s.tauG[joint]), color: "#9ca3af", dash: [4, 3], name: "gravity load" },
              ];
      let lo = Infinity, hi = -Infinity;
      series.forEach((s) => s.v.forEach((x) => { lo = Math.min(lo, x); hi = Math.max(hi, x); }));
      if (kind === "torque") { lo = Math.min(lo, -spec.torqueMax[joint]); hi = Math.max(hi, spec.torqueMax[joint]); }
      if (hi - lo < 1e-6) { hi += 1; lo -= 1; }
      const pad = (hi - lo) * 0.12;
      lo -= pad; hi += pad;
      const css = getComputedStyle(c);
      const grid = css.getPropertyValue("--rl-border") || "#333";
      const txt = css.getPropertyValue("--rl-dim") || "#888";
      const X = (i) => (i / (log.length - 1)) * (w - 40) + 36;
      const Y = (v) => h - 14 - ((v - lo) / (hi - lo)) * (h - 22);
      ctx.strokeStyle = grid;
      ctx.lineWidth = 1;
      ctx.font = "10px Inter, system-ui, sans-serif";
      ctx.fillStyle = txt;
      for (let k = 0; k <= 4; k++) {
        const v = lo + ((hi - lo) * k) / 4;
        const y = Y(v);
        ctx.beginPath(); ctx.moveTo(36, y); ctx.lineTo(w, y); ctx.stroke();
        ctx.fillText(v.toFixed(Math.abs(hi - lo) < 5 ? 2 : 0), 2, y + 3);
      }
      if (kind === "torque") {
        ctx.strokeStyle = "#ef4444";
        ctx.setLineDash([2, 3]);
        [spec.torqueMax[joint], -spec.torqueMax[joint]].forEach((v) => { ctx.beginPath(); ctx.moveTo(36, Y(v)); ctx.lineTo(w, Y(v)); ctx.stroke(); });
        ctx.setLineDash([]);
      }
      series.forEach((s) => {
        ctx.strokeStyle = s.color;
        ctx.lineWidth = 1.6;
        ctx.setLineDash(s.dash || []);
        ctx.beginPath();
        s.v.forEach((v, i) => (i ? ctx.lineTo(X(i), Y(v)) : ctx.moveTo(X(i), Y(v))));
        ctx.stroke();
      });
      ctx.setLineDash([]);
      ctx.fillStyle = txt;
      ctx.fillText(`${((log[log.length - 1].t - log[0].t)).toFixed(1)} s`, w - 30, h - 2);
    };
    draw();
    return () => cancelAnimationFrame(raf);
  }, [lab, joint, kind]);
  return <canvas ref={canvas} className="rl-plot" aria-label={`${kind} plot`} />;
}

function StepPlot({ result }) {
  const canvas = useRef(null);
  useEffect(() => {
    const c = canvas.current;
    if (!c || !result) return;
    const dpr = window.devicePixelRatio || 1;
    const w = c.clientWidth, h = c.clientHeight;
    c.width = w * dpr; c.height = h * dpr;
    const ctx = c.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const s = result.samples;
    const v0 = s[0][1], target = v0 + result.stepDeg;
    let lo = Math.min(v0, target, ...s.map((x) => x[1])), hi = Math.max(v0, target, ...s.map((x) => x[1]));
    const pad = (hi - lo) * 0.1 || 1; lo -= pad; hi += pad;
    const T = s[s.length - 1][0] || 1;
    const X = (t) => 8 + (t / T) * (w - 16);
    const Y = (v) => h - 8 - ((v - lo) / (hi - lo)) * (h - 16);
    ctx.strokeStyle = "#22c55e"; ctx.globalAlpha = 0.25;
    ctx.fillStyle = "#22c55e";
    const band = Math.abs(result.stepDeg) * 0.02;
    ctx.fillRect(8, Y(target + band), w - 16, Y(target - band) - Y(target + band));
    ctx.globalAlpha = 1;
    ctx.setLineDash([4, 3]); ctx.strokeStyle = "#9ca3af";
    ctx.beginPath(); ctx.moveTo(8, Y(target)); ctx.lineTo(w - 8, Y(target)); ctx.stroke();
    ctx.setLineDash([]); ctx.strokeStyle = "#ff6b2b"; ctx.lineWidth = 1.8;
    ctx.beginPath();
    s.forEach(([t, v], i) => (i ? ctx.lineTo(X(t), Y(v)) : ctx.moveTo(X(t), Y(v))));
    ctx.stroke();
  }, [result]);
  return <canvas ref={canvas} className="rl-plot rl-plot-small" aria-label="Step response" />;
}

export default function DataPanel({ lab, snap }) {
  const spec = lab.spec;
  const [joint, setJoint] = useState(1);
  const [kind, setKind] = useState("position");
  const [stepDeg, setStepDeg] = useState(20);
  const servo = spec.kind === "servo";
  const res = snap.stepResult;

  return (
    <div className="rl-stack">
      <div className="rl-card">
        <div className="rl-card-head">
          <h3>Joints</h3>
          <span className="rl-muted">{servo ? "Servo arm: commanded angle and PWM pulse" : "Encoder: 17-bit absolute"}</span>
        </div>
        <div className="rl-tablewrap">
          <table className="rl-table">
            <thead>
              <tr>
                <th>Joint</th>
                <th className="num">Angle</th>
                <th className="num">Speed</th>
                <th>Torque</th>
                <th className="num">{servo ? "PWM" : "Encoder"}</th>
              </tr>
            </thead>
            <tbody>
              {spec.joints.map((j, i) => {
                const load = Math.min(1, Math.abs(snap.tau[i]) / spec.torqueMax[i]);
                return (
                  <tr key={i} className={i === joint ? "is-sel" : ""} onClick={() => setJoint(i)}>
                    <td>{j.name}</td>
                    <td className="num">{snap.q[i].toFixed(1)}°</td>
                    <td className="num">{snap.qd[i].toFixed(0)}°/s</td>
                    <td>
                      <div className="rl-load" title={`${snap.tau[i].toFixed(2)} of ${spec.torqueMax[i]} N·m`}>
                        <i style={{ width: `${load * 100}%`, background: load > 0.9 ? "#ef4444" : load > 0.6 ? "#f59e0b" : "#22c55e" }} />
                      </div>
                    </td>
                    <td className="num">{servo ? `${snap.pwm[i]} µs` : Math.round((snap.encoder[i] / 360) * spec.encoderCounts).toLocaleString()}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      <div className="rl-card">
        <div className="rl-card-head">
          <h3>{spec.joints[joint].name}</h3>
          <div className="rl-seg rl-seg-small" role="radiogroup" aria-label="Plot">
            {["position", "velocity", "torque"].map((k) => (
              <button key={k} role="radio" aria-checked={kind === k} className={kind === k ? "is-on" : ""} onClick={() => setKind(k)}>{k}</button>
            ))}
          </div>
        </div>
        <LivePlot lab={lab} joint={joint} kind={kind} />
        <p className="rl-help">
          {kind === "position" && "Grey dashes: where the controller wants the joint. Orange: where it really is. The gap is the following error."}
          {kind === "velocity" && "Each move speeds up, cruises and slows down: a trapezoid. Short moves never reach full speed and look like a triangle."}
          {kind === "torque" && "Purple: motor torque. Grey: what gravity asks for. Red lines: the motor's limit."}
        </p>
      </div>

      <div className="rl-card">
        <div className="rl-card-head">
          <h3>{servo ? "Servo loop" : "PID tuning"}: {spec.joints[joint].name}</h3>
          <button className="rl-btn rl-btn-small rl-btn-ghost" onClick={() => lab.resetGains()}>Factory gains</button>
        </div>
        <div className="rl-gains">
          {(servo ? ["kp", "kd"] : ["kp", "ki", "kd"]).map((k) => {
            const base = (spec.controller[k] || [])[joint] || 0;
            const v = snap.gains[k][joint];
            return (
              <label key={k} className="rl-gain">
                <span>{k === "kp" ? "Kp (stiffness)" : k === "ki" ? "Ki (removes steady error)" : "Kd (damping)"}</span>
                <input
                  type="range"
                  min={0}
                  max={base * 3 || 1}
                  step={(base * 3) / 300 || 0.01}
                  value={v}
                  onChange={(e) => lab.setGain(k, joint, Number(e.target.value))}
                />
                <b>{v < 1 ? v.toFixed(3) : v.toFixed(0)}</b>
              </label>
            );
          })}
        </div>
        <div className="rl-row">
          <label className="rl-inline">
            Step
            <select className="rl-select" value={stepDeg} onChange={(e) => setStepDeg(Number(e.target.value))}>
              {[5, 10, 20, -20, 30].map((d) => <option key={d} value={d}>{d > 0 ? "+" : ""}{d}°</option>)}
            </select>
          </label>
          <button className="rl-btn rl-btn-primary" disabled={snap.busy || snap.stepRunning || snap.estop || !!snap.fault} onClick={() => lab.runStepTestStart(joint, stepDeg)}>
            {snap.stepRunning ? "Testing…" : "Run step test"}
          </button>
        </div>
        {res && res.joint === joint && (
          <>
            <StepPlot result={res} />
            <dl className="rl-stats">
              <div><dt>Overshoot</dt><dd>{res.overshoot.toFixed(1)}%</dd></div>
              <div><dt>Settling (2%)</dt><dd>{res.settle.toFixed(2)} s</dd></div>
              <div><dt>Final error</dt><dd>{res.finalError.toFixed(2)}°</dd></div>
            </dl>
          </>
        )}
        <p className="rl-help">
          {servo
            ? "An RC servo has only stiffness and a little damping. Under load it stops a few degrees short: that is the dead band plus droop."
            : "Raise Kp for a faster, stiffer joint; too much and it rings. Kd calms the overshoot. Ki slowly removes what is left, but too much makes it wobble."}
        </p>
      </div>

      <div className="rl-card">
        <div className="rl-card-head"><h3>Payload</h3></div>
        <p className="rl-help">
          In the gripper: {snap.payload ? `${snap.payload} kg` : "nothing"}. Rated payload: {spec.payloadMax} kg.
          {!servo && " The controller adds torque for the payload you tell it about."}
        </p>
        {!servo && (
          <label className="rl-inline">
            Payload setting (kg)
            <input
              className="rl-input"
              type="number"
              min="0"
              max="10"
              step="0.05"
              value={snap.payloadSetting}
              onChange={(e) => lab.setPayloadSetting(Number(e.target.value) || 0)}
            />
          </label>
        )}
      </div>

      <div className="rl-card">
        <div className="rl-card-head"><h3>DH parameters</h3><span className="rl-muted">standard convention</span></div>
        <div className="rl-tablewrap">
          <table className="rl-table">
            <thead>
              <tr><th>i</th><th className="num">a (mm)</th><th className="num">α (°)</th><th className="num">d (mm)</th><th className="num">θ offset (°)</th><th className="num">Limits (°)</th></tr>
            </thead>
            <tbody>
              {spec.dh.map((r, i) => (
                <tr key={i}>
                  <td>{i + 1}</td>
                  <td className="num">{(r.a * 1000).toFixed(0)}</td>
                  <td className="num">{(r.alpha * DEG).toFixed(0)}</td>
                  <td className="num">{(r.d * 1000).toFixed(0)}</td>
                  <td className="num">{(r.offset * DEG).toFixed(0)}</td>
                  <td className="num">{(spec.joints[i].min * DEG).toFixed(0)} to {(spec.joints[i].max * DEG).toFixed(0)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="rl-help">
          Each row turns by θ about Z, slides d along Z, slides a along the new X, then twists α about that X. Chain the rows and you get the tool's
          position: forward kinematics. Tool: {(spec.gripper.length * 1000).toFixed(0)} mm past the flange.
        </p>
      </div>
    </div>
  );
}
