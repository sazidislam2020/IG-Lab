import { useEffect, useRef, useState, useCallback } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../../contexts/AuthContext";
import { useTheme } from "../../contexts/ThemeContext";
import { ARMS } from "../../robot/specs";
import JogPanel from "./JogPanel";
import MachineSwitch from "./MachineSwitch";
import ProgramPanel from "./ProgramPanel";
import LessonsPanel from "./LessonsPanel";
import DataPanel from "./DataPanel";
import { TasterBanner, TasterLock } from "./TasterBanner";
import Icon from "../../components/Icon";
import "./robotlab.css";

const TABS = [
  { id: "jog", label: "Jog" },
  { id: "program", label: "Program" },
  { id: "lessons", label: "Lessons" },
  { id: "data", label: "Data" },
];

const fmt = (v, d = 1) => (Number.isFinite(v) ? v.toFixed(d) : "–");

// taster: the free taste for members without the robot_lab feature (see
// FeatureGate's taster prop in App.jsx): jogging and lesson 1 work, the rest
// shows a small lock. Members with the feature never get this prop.
export default function RobotLab({ taster = false }) {
  const { profile, isAdmin, isTeacher } = useAuth();
  const { colors: t, isDark } = useTheme();
  const host = useRef(null);
  const labRef = useRef(null);
  const [snap, setSnap] = useState(null);
  const [loadError, setLoadError] = useState("");
  const [tab, setTab] = useState("jog");
  const [armId, setArmId] = useState(() => localStorage.getItem("robotlab.arm") || "ir6");

  // Build the lab once; switching arms reuses it.
  useEffect(() => {
    let alive = true;
    let lab = null;
    (async () => {
      try {
        const [RAPIER, { Lab }] = await Promise.all([import("@dimforge/rapier3d"), import("../../robot/lab.js")]);
        if (!alive || !host.current) return;
        lab = new Lab(host.current, RAPIER, localStorage.getItem("robotlab.arm") || "ir6", (s) => setSnap(s));
        labRef.current = lab;
        if (import.meta.env.DEV) window.__robotLab = lab; // for testing in the browser console
      } catch (e) {
        console.error(e);
        if (alive) setLoadError("The 3D lab couldn't start in this browser. It needs WebGL and WebAssembly.");
      }
    })();
    return () => {
      alive = false;
      if (lab) lab.dispose();
      labRef.current = null;
    };
  }, []);

  const switchArm = useCallback((id) => {
    setArmId(id);
    localStorage.setItem("robotlab.arm", id);
    labRef.current?.setArm(id);
  }, []);

  // keyboard: space = E-stop toggle when not typing
  useEffect(() => {
    const onKey = (e) => {
      if (e.code !== "Space" || /INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName)) return;
      e.preventDefault();
      const lab = labRef.current;
      if (lab) lab.setEstop(!lab.robot.estop);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const lab = labRef.current;
  const back = isAdmin ? "/admin" : isTeacher ? "/teacher" : "/dashboard";
  const status = !snap ? "Starting" : snap.estop ? "E-stop" : snap.fault ? "Fault" : snap.program ? "Running" : snap.busy ? "Moving" : "Ready";
  const statusTone = { "E-stop": "danger", Fault: "danger", Running: "accent", Moving: "accent", Ready: "ok", Starting: "dim" }[status];

  const vars = {
    "--rl-bg": t.bg,
    "--rl-surface": t.surface,
    "--rl-card": t.card,
    "--rl-border": t.border,
    "--rl-border-strong": t.borderLight,
    "--rl-txt": t.txt,
    "--rl-txt2": t.txtSec,
    "--rl-dim": t.txtDim,
    "--rl-input": t.input,
    "--rl-hover": t.hover,
  };

  return (
    <div className={`rl ${isDark ? "rl-dark" : "rl-light"}`} style={vars}>
      <header className="rl-top">
        <Link to={back} className="rl-back">Back</Link>
        <h1 className="rl-title">Robot lab</h1>
        <MachineSwitch current="arm" />
        <div className="rl-arms" role="radiogroup" aria-label="Robot arm">
          {ARMS.map((a) => (
            <button
              key={a.id}
              role="radio"
              aria-checked={armId === a.id}
              className={`rl-arm ${armId === a.id ? "is-on" : ""}`}
              onClick={() => switchArm(a.id)}
              title={a.description}
            >
              {a.short}
            </button>
          ))}
        </div>
        <span className={`rl-status rl-tone-${statusTone}`} aria-live="polite">{status}</span>
        <button
          className={`rl-estop ${snap?.estop ? "is-pressed" : ""}`}
          onClick={() => lab?.setEstop(!lab.robot.estop)}
          aria-pressed={!!snap?.estop}
          title="Emergency stop (Space)"
        >
          <span>{snap?.estop ? "Release" : "STOP"}</span>
        </button>
      </header>
      {taster && <TasterBanner />}

      <div className="rl-main">
        <section className="rl-stage">
          <div ref={host} className="rl-canvas" aria-label="3D view of the robot cell. Drag to orbit, scroll or pinch to zoom." />
          {loadError && <div className="rl-banner rl-banner-danger">{loadError}</div>}
          {snap?.estop && (
            <div className="rl-banner rl-banner-danger">
              Emergency stop. Brakes on, all motion cancelled. Press Release (or Space) when it is safe.
            </div>
          )}
          {snap?.fault && !snap.estop && (
            <div className="rl-banner rl-banner-danger">
              <span>{snap.fault.message}</span>
              <button className="rl-btn rl-btn-light" onClick={() => lab?.resetFault()}>Reset fault</button>
            </div>
          )}
          {snap?.warning && !snap.fault && !snap.estop && <div className="rl-banner rl-banner-warn">{snap.warning}</div>}

          {snap && (
            <div className="rl-readout" aria-label="Tool position">
              <div className="rl-readout-row">
                <span>X</span><b>{fmt(snap.tool.x)}</b>
                <span>Y</span><b>{fmt(snap.tool.y)}</b>
                <span>Z</span><b>{fmt(snap.tool.z)}</b>
                <em>mm</em>
              </div>
              <div className="rl-readout-row rl-readout-sub">
                <span>Rx</span><b>{fmt(snap.tool.rx)}</b>
                <span>Ry</span><b>{fmt(snap.tool.ry)}</b>
                <span>Rz</span><b>{fmt(snap.tool.rz)}</b>
                <em>deg</em>
              </div>
              <div className="rl-sing" title="How far the arm is from a singularity (0 = singular: it has lost a direction of motion)">
                <span>Singularity</span>
                <div className="rl-sing-bar"><i style={{ width: `${Math.min(100, snap.manip * 100)}%`, background: snap.manip < 0.12 ? "#ef4444" : snap.manip < 0.3 ? "#f59e0b" : "#22c55e" }} /></div>
              </div>
              {snap.grip.held && <div className="rl-held">Holding {snap.grip.held}</div>}
            </div>
          )}

          {snap && (
            <div className="rl-viewtools">
              {[
                ["frames", "Frames"],
                ["trace", "Trace"],
                ["workspace", "Workspace"],
              ].map(([k, l]) => (
                <button key={k} className={`rl-chip ${snap.toggles[k] ? "is-on" : ""}`} aria-pressed={snap.toggles[k]} onClick={() => lab?.setToggle(k, !snap.toggles[k])}>
                  {l}
                </button>
              ))}
              <button className="rl-chip" onClick={() => lab && lab.view.resetCamera(lab.spec)}>Reset view</button>
              <button className="rl-chip" onClick={() => lab?.resetScene()}>Reset cell</button>
            </div>
          )}
        </section>

        <aside className="rl-panel">
          <nav className="rl-tabs" role="tablist">
            {TABS.map((x) => (
              <button key={x.id} role="tab" aria-selected={tab === x.id} className={`rl-tab ${tab === x.id ? "is-on" : ""}`} onClick={() => setTab(x.id)}>
                {x.label}
                {taster && (x.id === "program" || x.id === "data") && (
                  <span className="rl-tab-lock"><Icon name="lock" size={12} /><span className="rl-sr"> (locked)</span></span>
                )}
              </button>
            ))}
          </nav>
          <div className="rl-panel-body">
            {!snap || !lab ? (
              <p className="rl-muted">Loading the robot cell…</p>
            ) : tab === "jog" ? (
              <JogPanel key={snap.armId} lab={lab} snap={snap} />
            ) : taster && (tab === "program" || tab === "data") ? (
              <TasterLock what={tab} />
            ) : tab === "program" ? (
              <ProgramPanel key={snap.armId} lab={lab} snap={snap} />
            ) : tab === "lessons" ? (
              <LessonsPanel key={`${snap.armId}-${profile?.id}`} lab={lab} snap={snap} userId={profile?.id} onOpenTab={setTab} taster={taster} />
            ) : (
              <DataPanel lab={lab} snap={snap} />
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
