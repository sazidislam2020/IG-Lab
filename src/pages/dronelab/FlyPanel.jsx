import { useEffect, useRef, useState } from "react";
import { useLang } from "../../i18n/LanguageContext";
import { ConsoleLine } from "./CodePanel";

const STEPS = [20, 50, 100];

// Manual flying: one button, one command. The commands are listed as code to copy into a program.
export default function FlyPanel({ lab, snap, onUseCode }) {
  const { t, n } = useLang();
  const [step, setStep] = useState(50);
  const [history, setHistory] = useState([]);
  const box = useRef(null);
  const flying = snap.state === "flying";
  const busy = snap.busy || snap.running;

  useEffect(() => {
    if (box.current) box.current.scrollTop = box.current.scrollHeight;
  }, [history.length]);

  const go = (name, ...args) => {
    lab.manual(name, ...args);
    setHistory((h) => [...h, `${name}(${args.join(", ")})`]);
  };
  const angle = step === 20 ? 45 : 90;
  const btn = (label, name, arg, enabled) => (
    <button className="rl-jogbtn dl-flybtn" disabled={busy || !enabled} onClick={() => (arg == null ? go(name) : go(name, arg))}>
      {label}
    </button>
  );

  return (
    <div className="rl-stack">
      <p className="rl-help">{t("drone.fly_intro")}</p>
      <div className="rl-row rl-wrap">
        <span className="rl-muted">{t("drone.fly_step")}</span>
        <div className="rl-seg rl-seg-small" role="radiogroup" aria-label={t("drone.fly_step")}>
          {STEPS.map((s) => (
            <button key={s} role="radio" aria-checked={step === s} className={step === s ? "is-on" : ""} onClick={() => setStep(s)}>
              {n(s)} cm
            </button>
          ))}
        </div>
      </div>
      <div className="dl-flygrid">
        {btn(t("drone.fly_takeoff"), "takeoff", null, snap.state === "landed")}
        {btn(t("drone.fly_forward"), "forward", step, flying)}
        {btn(t("drone.fly_land"), "land", null, flying)}
        {btn(t("drone.fly_left"), "left", step, flying)}
        {btn(t("drone.fly_back"), "back", step, flying)}
        {btn(t("drone.fly_right"), "right", step, flying)}
        {btn(t("drone.fly_turn_left"), "turn_left", angle, flying)}
        {btn(t("drone.fly_up"), "up", step, flying)}
        {btn(t("drone.fly_turn_right"), "turn_right", angle, flying)}
        {btn(t("drone.fly_pick"), "pick", null, flying && !snap.holding)}
        {btn(t("drone.fly_down"), "down", step, flying)}
        {btn(t("drone.fly_drop"), "drop", null, flying && snap.holding)}
      </div>
      <p className="rl-help">{t("drone.fly_not_counted")}</p>
      <div className="rl-console" ref={box} aria-live="polite">
        {history.length === 0 && <div className="rl-muted">{t("drone.fly_none")}</div>}
        {history.map((h, i) => <div key={i} className="rl-msg dl-msg-cmd">{h}</div>)}
        {snap.console.filter((m) => m.kind === "err").slice(-1).map((m) => <ConsoleLine key={m.id} m={m} />)}
      </div>
      <div className="rl-row">
        <button className="rl-btn rl-btn-primary" disabled={!history.length} onClick={() => onUseCode(history.join("\n") + "\n")}>{t("drone.fly_copy")}</button>
        <button className="rl-btn" disabled={!history.length} onClick={() => setHistory([])}>{t("drone.fly_clear")}</button>
      </div>
    </div>
  );
}
