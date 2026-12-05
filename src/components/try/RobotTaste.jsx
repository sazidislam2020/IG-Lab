// /try: move a real 3D servo arm with sliders, or run a one-tap demo.
// The scene (three.js) loads on demand; sliders work as soon as it is there.
import { useEffect, useRef, useState } from "react";
import { useLang } from "../../i18n/LanguageContext";
import { useTheme } from "../../contexts/ThemeContext";
import { track } from "../../lib/analytics";
import { SPEC, START, OPEN, DEMOS, toolMm } from "./robotDemos";
import { RAD, DEG } from "../../robot/specs";

const reducedMotion = () => typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
const JOINT_KEYS = ["j_base", "j_shoulder", "j_elbow", "j_wrist_pitch", "j_wrist_roll"];

export default function RobotTaste() {
  const { t, n } = useLang();
  const { isDark } = useTheme();
  const host = useRef(null);
  const sceneRef = useRef(null);
  const tracked = useRef(false);
  const [q, setQ] = useState(START);
  const [grip, setGrip] = useState(OPEN);
  const [ready, setReady] = useState(false);
  const [err, setErr] = useState("");
  const [playing, setPlaying] = useState("");
  const [note, setNote] = useState("");

  useEffect(() => {
    let alive = true;
    let scene = null;
    import("./robotScene.js")
      .then(({ TasteScene }) => {
        if (!alive || !host.current) return;
        scene = new TasteScene(host.current); // theme is set by the effect below once ready
        scene.setPose(START, OPEN);
        sceneRef.current = scene;
        setReady(true);
      })
      .catch(() => alive && setErr("robot_error"));
    return () => {
      alive = false;
      if (scene) scene.dispose();
      sceneRef.current = null;
    };
  }, []);

  useEffect(() => { sceneRef.current?.setTheme(isDark); }, [isDark, ready]);

  const touched = () => {
    if (tracked.current) return;
    tracked.current = true;
    track("try_robot");
  };

  const setJoint = (i, valueDeg) => {
    const s = sceneRef.current;
    if (!s) return;
    touched();
    s.stop();
    setPlaying("");
    const j = SPEC.joints[i];
    const v = Math.min(j.max, Math.max(j.min, valueDeg * RAD));
    const next = q.slice();
    next[i] = v;
    setQ(next);
    s.setPose(next, grip);
  };

  const toggleGrip = () => {
    const s = sceneRef.current;
    if (!s) return;
    touched();
    s.stop();
    setPlaying("");
    if (grip > OPEN / 2) {
      const g = 0.018;
      setGrip(g);
      s.setPose(q, g);
      setNote(s.tryGrab() ? "robot_note_holding" : "robot_note_missed");
    } else {
      s.drop();
      setGrip(OPEN);
      s.setPose(q, OPEN);
      setNote("");
    }
  };

  const runDemo = (name) => {
    const s = sceneRef.current;
    if (!s) return;
    touched();
    const steps = DEMOS[name](q);
    if (!steps) return setNote("robot_note_unreachable");
    if (name === "pick" && s.held) s.drop();
    if (name === "pick") s.resetBlock();
    if (name === "square") s.clearTrace();
    setNote("");
    setPlaying(name);
    s.play(steps, {
      reduced: reducedMotion(),
      onFrame: (nq, g) => { setQ(nq); setGrip(g); },
      onDone: () => setPlaying(""),
    });
  };

  const reset = () => {
    const s = sceneRef.current;
    if (!s) return;
    s.stop();
    s.resetBlock();
    s.clearTrace();
    s.setPose(START, OPEN);
    setQ(START);
    setGrip(OPEN);
    setPlaying("");
    setNote("");
  };

  const tool = toolMm(q);
  const fmt = (v) => n(Math.round(v));

  return (
    <div className="try-robot">
      <div className="try-stage">
        <div ref={host} className="try-canvas" role="img" aria-label={t("try.robot_canvas_label")} />
        {!ready && !err && <div className="try-stage-msg">{t("try.robot_loading")}</div>}
        {err && <div className="try-stage-msg">{t(`try.${err}`)}</div>}
        {ready && (
          <div className="try-stage-tools">
            <button type="button" className="try-chip" onClick={() => sceneRef.current?.turn(-1)} aria-label={t("try.robot_turn_left")}>⟲</button>
            <button type="button" className="try-chip" onClick={() => sceneRef.current?.turn(1)} aria-label={t("try.robot_turn_right")}>⟳</button>
          </div>
        )}
        <div className="try-readout" aria-live="off">
          <span>{t("try.robot_tool")}</span>
          <b>X {fmt(tool[0])}</b><b>Y {fmt(tool[1])}</b><b>Z {fmt(tool[2])}</b>
          <em>{t("try.mm")}</em>
        </div>
      </div>

      <div className="try-controls">
        <div className="try-demos" role="group" aria-label={t("try.robot_demos")}>
          {["pick", "wave", "square"].map((d) => (
            <button key={d} type="button" className={`try-btn${playing === d ? " is-on" : ""}`} disabled={!ready} onClick={() => runDemo(d)} aria-pressed={playing === d}>
              {t(`try.robot_demo_${d}`)}
            </button>
          ))}
        </div>
        {playing && <p className="try-small" aria-live="polite">{t(`try.robot_playing_${playing}`)}</p>}
        {note && <p className="try-small" aria-live="polite">{t(`try.${note}`)}</p>}

        <ul className="try-joints">
          {SPEC.joints.map((j, i) => {
            const d = Math.round(q[i] * DEG);
            const id = `try-j${i}`;
            return (
              <li key={i} className="try-joint">
                <label htmlFor={id}>{t(`try.${JOINT_KEYS[i]}`, { n: n(i + 1) })}</label>
                <div className="try-joint-row">
                  <button type="button" className="try-step" disabled={!ready} onClick={() => setJoint(i, d - 10)} aria-label={t("try.robot_minus", { joint: n(i + 1) })}>−</button>
                  <input
                    id={id}
                    type="range"
                    min={Math.round(j.min * DEG)}
                    max={Math.round(j.max * DEG)}
                    step={1}
                    value={d}
                    disabled={!ready}
                    onChange={(e) => setJoint(i, Number(e.target.value))}
                    aria-valuetext={t("try.deg_value", { v: n(d) })}
                  />
                  <button type="button" className="try-step" disabled={!ready} onClick={() => setJoint(i, d + 10)} aria-label={t("try.robot_plus", { joint: n(i + 1) })}>+</button>
                  <output htmlFor={id} className="try-val">{n(d)}°</output>
                </div>
              </li>
            );
          })}
        </ul>
        <div className="try-row">
          <button type="button" className="try-btn" disabled={!ready} onClick={toggleGrip}>
            {grip > OPEN / 2 ? t("try.robot_close") : t("try.robot_open")}
          </button>
          <button type="button" className="try-btn try-btn-ghost" disabled={!ready} onClick={reset}>{t("try.reset")}</button>
        </div>
        <p className="try-explain">{t("try.robot_explain")}</p>
      </div>
    </div>
  );
}
