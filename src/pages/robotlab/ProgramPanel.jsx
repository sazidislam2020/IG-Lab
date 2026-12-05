import { useEffect, useRef, useState } from "react";
import { SAMPLE_PROGRAMS } from "../../robot/program";

const HELP = [
  ["MOVEJ p", "joint move (fast, curved path)"],
  ["MOVEL p", "straight-line move"],
  ["p = [x, y, z]", "point in mm, tool down"],
  ["p = [x, y, z, yaw]", "tool down, turned"],
  ["p = FIND red", "camera finds a part"],
  ["p + [0, 0, 50]", "50 mm above p"],
  ["OPEN, CLOSE", "gripper"],
  ["SPEED 50, WAIT 0.5", "speed %, seconds"],
  ["PAYLOAD 0.2", "load in the gripper, kg"],
  ["REPEAT 3 ... END", "loop"],
  ["HOME, READY, PRINT p", ""],
];

const keyFor = (armId) => `robotlab.program.${armId}`;

export default function ProgramPanel({ lab, snap }) {
  const armId = snap.armId;
  const [code, setCode] = useState(() => localStorage.getItem(keyFor(armId)) || SAMPLE_PROGRAMS.pick(lab.spec));
  const [showHelp, setShowHelp] = useState(false);
  const ta = useRef(null);
  const gutter = useRef(null);
  const consoleEnd = useRef(null);

  useEffect(() => {
    localStorage.setItem(keyFor(armId), code);
  }, [code, armId]);
  useEffect(() => {
    // scroll only the console box (scrollIntoView would move the whole page)
    const box = consoleEnd.current;
    if (box) box.scrollTop = box.scrollHeight;
  }, [snap.console.length]);

  const lines = code.split("\n").length;
  const running = !!snap.program;
  const current = snap.program?.line || 0;

  const onKeyDown = (e) => {
    if (e.key === "Tab") {
      e.preventDefault();
      const el = e.currentTarget;
      const { selectionStart: s, selectionEnd: en } = el;
      const next = code.slice(0, s) + "  " + code.slice(en);
      setCode(next);
      requestAnimationFrame(() => { el.selectionStart = el.selectionEnd = s + 2; });
    }
  };

  return (
    <div className="rl-stack">
      <div className="rl-row rl-wrap">
        {!running ? (
          <>
            <button className="rl-btn rl-btn-primary" disabled={snap.estop || !!snap.fault} onClick={() => lab.startProgram(code)}>Run</button>
            <button className="rl-btn" disabled={snap.estop || !!snap.fault} onClick={() => lab.startProgram(code, { step: true })}>Step through</button>
          </>
        ) : (
          <>
            {snap.program.paused ? (
              <>
                <button className="rl-btn rl-btn-primary" onClick={() => lab.stepProgram()}>Step</button>
                <button className="rl-btn" onClick={() => lab.pauseProgram(false)}>Continue</button>
              </>
            ) : (
              <button className="rl-btn" onClick={() => lab.pauseProgram(true)}>Pause</button>
            )}
            <button className="rl-btn rl-btn-danger" onClick={() => lab.stopProgram()}>Stop</button>
          </>
        )}
        <select className="rl-select" aria-label="Load an example program" value="" onChange={(e) => { if (e.target.value) setCode(SAMPLE_PROGRAMS[e.target.value](lab.spec)); }} disabled={running}>
          <option value="">Load example…</option>
          <option value="pick">Pick and place</option>
          <option value="square">Square (MOVEL)</option>
          <option value="stack">Stacking</option>
        </select>
        <button className="rl-btn rl-btn-ghost" onClick={() => setShowHelp((v) => !v)} aria-expanded={showHelp}>Commands</button>
      </div>

      {showHelp && (
        <dl className="rl-cmdhelp">
          {HELP.map(([k, v]) => (
            <div key={k}><dt><code>{k}</code></dt><dd>{v}</dd></div>
          ))}
        </dl>
      )}

      <div className={`rl-editor ${running ? "is-running" : ""}`}>
        <div className="rl-gutter" ref={gutter} aria-hidden="true">
          {Array.from({ length: lines }, (_, i) => (
            <div key={i} className={i + 1 === current ? "is-current" : ""}>{i + 1}</div>
          ))}
        </div>
        <textarea
          ref={ta}
          value={code}
          onChange={(e) => setCode(e.target.value)}
          onScroll={(e) => { if (gutter.current) gutter.current.scrollTop = e.currentTarget.scrollTop; }}
          onKeyDown={onKeyDown}
          spellCheck={false}
          readOnly={running}
          aria-label="Robot program"
          wrap="off"
        />
      </div>
      {running && <p className="rl-help">Running line {current}. The program can't be edited while it runs.</p>}

      <div className="rl-console" role="log" aria-label="Controller messages" ref={consoleEnd}>
        {snap.console.length === 0 && <div className="rl-muted">Controller messages appear here.</div>}
        {snap.console.map((m, i) => (
          <div key={i} className={`rl-msg rl-msg-${m.kind}`}>
            <span>{m.t.toFixed(1)}s</span> {m.text}
          </div>
        ))}
      </div>
    </div>
  );
}
