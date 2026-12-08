// The arm lab's Industrial mode: write ABB RAPID, teach points from the pendant, watch the I/O.
import { useEffect, useMemo, useState } from "react";
import { useLang } from "../../i18n/LanguageContext";
import { SAMPLE_INDUSTRIAL, declaredData, robtargetText, OUTPUTS, INPUTS } from "../../robot/program_industrial";
import { CodeEditor, ControllerConsole } from "./ProgramParts";

const keyFor = (armId) => `robotlab.rapid.${armId}`;
const BASE = { R: [1, 0, 0, 0, 1, 0, 0, 0, 1], p: [0, 0, 0] };
const NONE = { points: [], wobjs: [] };

const HELP = [
  ["PROC main() … ENDPROC", "h_proc"],
  ["CONST robtarget p10 := [[300,0,200],[0,1,0,0],…];", "h_robtarget"],
  ["MoveJ p10, v500, fine, tGripper;", "h_movej"],
  ["MoveL p10, v200, z10, tGripper;", "h_movel"],
  ["MoveAbsJ j1, v500, fine, tool0;", "h_moveabsj"],
  ["Offs(p10, 0, 0, 50)", "h_offs"],
  ["v100, v500, vmax", "h_speed"],
  ["fine, z10", "h_zone"],
  ["tool0, tGripper", "h_tool"],
  ["… \\WObj:=wobjTable;", "h_wobj"],
  ["SetDO doGrip, 1;", "h_setdo"],
  ["WaitDI diGripped, 1;", "h_waitdi"],
  ["WaitTime 0.5;", "h_waittime"],
  ['TPWrite "text" \\Num:=n;', "h_tpwrite"],
  ["VAR num n := 0;", "h_data"],
  ["FOR i FROM 1 TO 3 DO … ENDFOR", "h_for"],
  ["IF … THEN … ELSE … ENDIF", "h_if"],
  ["WHILE … DO … ENDWHILE", "h_while"],
  ["Stop;", "h_stop"],
  ["! comment", "h_comment"],
];

/** The next free point name in steps of 10, as pendants name them: p10, p20, ... */
function nextName(code) {
  const used = new Set([...code.matchAll(/\bp(\d+)\b/g)].map((m) => Number(m[1])));
  let n = 10;
  while (used.has(n)) n += 10;
  return `p${n}`;
}

/** Add a declaration line above the first PROC (module data, as a real pendant does). */
function insertDecl(code, line) {
  const lines = code.split("\n");
  let at = lines.findIndex((l) => /^\s*PROC\b/i.test(l));
  if (at < 0) at = lines.findIndex((l) => /^\s*MODULE\b/i.test(l)) + 1;
  lines.splice(at, 0, line);
  return lines.join("\n");
}

export default function IndustrialPanel({ lab, snap }) {
  const { t, n } = useLang();
  const armId = snap.armId;
  const [code, setCode] = useState(() => localStorage.getItem(keyFor(armId)) || SAMPLE_INDUSTRIAL.pick(lab.spec));
  const [showHelp, setShowHelp] = useState(false);
  const [wobjName, setWobjName] = useState("wobj0");

  useEffect(() => { localStorage.setItem(keyFor(armId), code); }, [code, armId]);

  // Points and work objects the program declares. While the code has an error, keep the last good list.
  const parsed = useMemo(() => declaredData(code, lab.spec), [code, lab.spec]);
  const [lastGood, setLastGood] = useState(parsed || NONE);
  if (parsed && parsed !== lastGood) setLastGood(parsed);
  const data = parsed || lastGood;
  const wobjs = [{ name: "wobj0", frame: BASE }, ...data.wobjs];
  const wobj = wobjs.find((w) => w.name === wobjName) || wobjs[0];

  useEffect(() => { lab.showWobjs(data.wobjs); }, [lab, data]);
  useEffect(() => () => lab.showWobjs([]), [lab]);

  const running = !!snap.program;
  const blocked = snap.estop || !!snap.fault;
  const current = snap.program?.line || 0;

  const teach = () => {
    const name = nextName(code);
    const text = `  CONST robtarget ${name} := ${robtargetText(lab.poseIn(wobj.frame))};`;
    setCode((c) => insertDecl(c, text));
    lab.log(`${name} taught`, "ok", "msg_taught", { name, wobj: wobj.name });
  };

  const modify = (pt) => {
    const lines = code.split("\n");
    const i = pt.line - 1;
    const value = robtargetText(lab.poseIn(wobj.frame));
    const next = lines[i].replace(/(:=\s*)(.*?)(;\s*(!.*)?)$/, (m, a, b, c) => a + value + c);
    if (next === lines[i]) return;
    lines[i] = next;
    setCode(lines.join("\n"));
    lab.log(`${pt.name} modified`, "ok", "msg_modified", { name: pt.name });
  };

  return (
    <div className="rl-stack">
      <p className="rl-help">{t("robot.mode_hint_industrial")}</p>
      <div className="rl-row rl-wrap">
        {!running ? (
          <>
            <button className="rl-btn rl-btn-primary" disabled={blocked} onClick={() => lab.startProgram(code, { lang: "industrial" })}>{t("robot.run")}</button>
            <button className="rl-btn" disabled={blocked} onClick={() => lab.startProgram(code, { lang: "industrial", step: true })}>{t("robot.step_through")}</button>
          </>
        ) : (
          <>
            {snap.program.paused ? (
              <>
                <button className="rl-btn rl-btn-primary" onClick={() => lab.stepProgram()}>{t("robot.step")}</button>
                <button className="rl-btn" onClick={() => lab.pauseProgram(false)}>{t("robot.continue")}</button>
              </>
            ) : (
              <button className="rl-btn" onClick={() => lab.pauseProgram(true)}>{t("robot.pause")}</button>
            )}
            <button className="rl-btn rl-btn-danger" onClick={() => lab.stopProgram()}>{t("robot.stop")}</button>
          </>
        )}
        <select className="rl-select" aria-label={t("robot.load_example")} value="" disabled={running}
          onChange={(e) => { if (e.target.value) setCode(SAMPLE_INDUSTRIAL[e.target.value](lab.spec)); }}>
          <option value="">{t("robot.load_example")}</option>
          <option value="pick">{t("robot.ex_pick")}</option>
          <option value="wobj">{t("robot.ex_wobj")}</option>
          <option value="teach">{t("robot.ex_teach")}</option>
        </select>
        <button className="rl-btn rl-btn-ghost" onClick={() => setShowHelp((v) => !v)} aria-expanded={showHelp}>{t("robot.commands")}</button>
      </div>

      {showHelp && (
        <dl className="rl-cmdhelp">
          {HELP.map(([k, h]) => (
            <div key={k}><dt><code>{k}</code></dt><dd>{t(`robot.${h}`)}</dd></div>
          ))}
        </dl>
      )}

      <CodeEditor code={code} setCode={setCode} running={running} current={current} label={t("robot.editor_label")} />
      {running && <p className="rl-help">{t("robot.running_line", { n: n(current) })}</p>}

      <ControllerConsole snap={snap} />

      <section className="rl-card" aria-label={t("robot.teach_title")}>
        <div className="rl-card-head">
          <h3>{t("robot.teach_title")}</h3>
          <div className="rl-row">
            <label className="rl-inline">
              {t("robot.wobj_label")}
              <select className="rl-select" value={wobj.name} onChange={(e) => setWobjName(e.target.value)}>
                {wobjs.map((w) => <option key={w.name} value={w.name}>{w.name}</option>)}
              </select>
            </label>
            <button className="rl-btn rl-btn-primary rl-btn-small" disabled={running} onClick={teach}>{t("robot.teach_btn")}</button>
          </div>
        </div>
        <p className="rl-help">{t("robot.teach_hint")}</p>
        <h3 className="rl-subhead">{t("robot.points_title")}</h3>
        {!parsed && <p className="rl-muted">{t("robot.points_error")}</p>}
        {data.points.length === 0 ? (
          <p className="rl-muted">{t("robot.points_empty")}</p>
        ) : (
          <div className="rl-tablewrap">
            <table className="rl-table">
              <thead><tr><th>robtarget</th><th className="num">X</th><th className="num">Y</th><th className="num">Z</th><th /></tr></thead>
              <tbody>
                {data.points.map((pt) => (
                  <tr key={pt.name}>
                    <td><code>{pt.name}</code></td>
                    {pt.pose.p.map((v, i) => <td key={i} className="num">{Math.round(v * 1000)}</td>)}
                    <td className="rl-points-actions">
                      <button className="rl-btn rl-btn-small" disabled={running || blocked} onClick={() => lab.goTo(wobj.frame, pt.pose, pt.name)}>{t("robot.go_to")}</button>
                      <button className="rl-btn rl-btn-small" disabled={running} title={t("robot.modify_title", { name: pt.name })} onClick={() => modify(pt)}>{t("robot.modify")}</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="rl-card" aria-label={t("robot.io_title")}>
        <div className="rl-card-head"><h3>{t("robot.io_title")}</h3></div>
        <ul className="rl-io">
          {OUTPUTS.map((s) => (
            <li key={s}>
              <button className={`rl-io-lamp ${snap.io[s] ? "is-on" : ""}`} disabled={running || blocked} aria-pressed={!!snap.io[s]}
                onClick={() => lab.ioSet(s, snap.io[s] ? 0 : 1)}>{snap.io[s] ? t("robot.io_on") : t("robot.io_off")}</button>
              <code>{s}</code><span className="rl-muted">{t("robot.io_out")}: {t(`robot.io_${s}`)}</span>
            </li>
          ))}
          {INPUTS.map((s) => (
            <li key={s}>
              <span className={`rl-io-lamp is-input ${snap.io[s] ? "is-on" : ""}`}>{snap.io[s] ? t("robot.io_on") : t("robot.io_off")}</span>
              <code>{s}</code><span className="rl-muted">{t("robot.io_in")}: {t(`robot.io_${s}`)}</span>
            </li>
          ))}
        </ul>
        <p className="rl-help">{t("robot.io_hint")}</p>
      </section>
    </div>
  );
}
