import { useEffect, useState } from "react";
import { SAMPLE_PROGRAMS } from "../../robot/program";
import { useLang } from "../../i18n/LanguageContext";
import { CodeEditor, ControllerConsole } from "./ProgramParts";
import IndustrialPanel from "./IndustrialPanel";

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

const LANG_KEY = "robotlab.lang";

/** The Program tab: Kids language or Industrial (ABB RAPID). */
export default function ProgramPanel({ lab, snap }) {
  const { t } = useLang();
  const [lang, setLang] = useState(() => (localStorage.getItem(LANG_KEY) === "industrial" ? "industrial" : "kids"));
  const running = !!snap.program;
  const pick = (l) => { setLang(l); localStorage.setItem(LANG_KEY, l); };
  return (
    <div className="rl-stack">
      <div className="rl-seg" role="radiogroup" aria-label={t("robot.mode_label")}>
        {[["kids", t("robot.mode_kids")], ["industrial", t("robot.mode_industrial")]].map(([k, l]) => (
          <button key={k} role="radio" aria-checked={lang === k} className={lang === k ? "is-on" : ""} disabled={running && lang !== k} onClick={() => pick(k)}>
            {l}
          </button>
        ))}
      </div>
      {lang === "industrial" ? <IndustrialPanel lab={lab} snap={snap} /> : <KidsProgram lab={lab} snap={snap} />}
    </div>
  );
}

function KidsProgram({ lab, snap }) {
  const armId = snap.armId;
  const [code, setCode] = useState(() => localStorage.getItem(keyFor(armId)) || SAMPLE_PROGRAMS.pick(lab.spec));
  const [showHelp, setShowHelp] = useState(false);

  useEffect(() => {
    localStorage.setItem(keyFor(armId), code);
  }, [code, armId]);

  const running = !!snap.program;
  const current = snap.program?.line || 0;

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

      <CodeEditor code={code} setCode={setCode} running={running} current={current} label="Robot program" />
      {running && <p className="rl-help">Running line {current}. The program can't be edited while it runs.</p>}

      <ControllerConsole snap={snap} />
    </div>
  );
}
