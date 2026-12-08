import { useEffect, useRef, useState } from "react";
import { useLang } from "../../i18n/LanguageContext";

const HELP = [
  ["takeoff()", "help_takeoff"],
  ["land()", "help_land"],
  ["forward(100)", "help_forward"],
  ["up(50)  down(50)", "help_up"],
  ["turn_left(90)  turn_right(90)", "help_turn"],
  ["fly_to(x, y, z)", "help_fly_to"],
  ["hover(2)", "help_hover"],
  ["pick()", "help_pick"],
  ["drop()", "help_drop"],
  ["set_speed(50)", "help_speed"],
  ["height()", "help_height"],
  ["distance_ahead()", "help_distance"],
  ["color_below()", "help_color"],
  ["position()", "help_position"],
  ["heading()", "help_heading"],
  ["battery()", "help_battery"],
  ["holding()", "help_holding"],
];

/** One console line: a command, printed output, a lab message or an error. */
export function ConsoleLine({ m }) {
  const { t, n } = useLang();
  if (m.kind === "cmd") return <div className="rl-msg dl-msg-cmd">› {m.text}</div>;
  if (m.kind === "out") return <div className="rl-msg dl-msg-out">{m.text}</div>;
  if (m.kind === "sys") return <div className={`rl-msg ${m.key === "log_done" ? "rl-msg-ok" : ""}`}>{t(`drone.${m.key}`)}</div>;
  const e = m.error || {};
  const where = e.line ? `${t("drone.line", { line: n(e.line) })}: ` : "";
  let text;
  if (e.type === "idle") text = t("drone.err_idle");
  else if (e.type === "load") text = t("drone.err_load");
  else if (e.type === "drone") text = e.key === "err_crash" ? t("drone.err_crash", { what: t(`drone.crash_${e.vars?.what || "obstacle"}`) }) : t(`drone.${e.key}`);
  else text = `${e.type}: ${e.message}`;
  const hintKey = ["NameError", "SyntaxError", "IndentationError", "TypeError"].includes(e.type) ? `drone.hint_${e.type}` : null;
  return (
    <div className="rl-msg rl-msg-error">
      {where}{text}
      {hintKey && <div className="dl-msg-hint">{t(hintKey)}</div>}
    </div>
  );
}

export default function CodePanel({ code, setCode, snap }) {
  const { t } = useLang();
  const [showHelp, setShowHelp] = useState(false);
  const gutter = useRef(null);
  const box = useRef(null);
  const running = snap.running;
  const lines = code.split("\n").length;

  useEffect(() => {
    if (box.current) box.current.scrollTop = box.current.scrollHeight;
  }, [snap.console.length]);

  const onKeyDown = (e) => {
    const el = e.currentTarget;
    const { selectionStart: s, selectionEnd: en } = el;
    if (e.key === "Tab") {
      e.preventDefault();
      const next = code.slice(0, s) + "    " + code.slice(en);
      setCode(next);
      requestAnimationFrame(() => { el.selectionStart = el.selectionEnd = s + 4; });
    } else if (e.key === "Enter") {
      // keep the indent, and indent one more after a line ending in ":"
      const lineStart = code.lastIndexOf("\n", s - 1) + 1;
      const line = code.slice(lineStart, s);
      let indent = line.match(/^\s*/)[0];
      if (/:\s*$/.test(line)) indent += "    ";
      if (!indent) return;
      e.preventDefault();
      const next = code.slice(0, s) + "\n" + indent + code.slice(en);
      setCode(next);
      requestAnimationFrame(() => { el.selectionStart = el.selectionEnd = s + 1 + indent.length; });
    }
  };

  return (
    <div className="rl-stack">
      <div className="rl-row rl-wrap">
        <b className="dl-label">{t("drone.code_label")}</b>
        <button className="rl-btn rl-btn-small rl-btn-ghost" onClick={() => setShowHelp((v) => !v)} aria-expanded={showHelp}>
          {showHelp ? t("drone.help_hide") : t("drone.help_show")}
        </button>
      </div>
      {showHelp && (
        <dl className="rl-cmdhelp dl-cmdhelp">
          {HELP.map(([k, v]) => (
            <div key={k}><dt><code>{k}</code></dt><dd>{t(`drone.${v}`)}</dd></div>
          ))}
        </dl>
      )}
      <div className={`rl-editor ${running ? "is-running" : ""}`}>
        <div className="rl-gutter" ref={gutter} aria-hidden="true">
          {Array.from({ length: lines }, (_, i) => <div key={i}>{i + 1}</div>)}
        </div>
        <textarea
          value={code}
          onChange={(e) => setCode(e.target.value)}
          onScroll={(e) => { if (gutter.current) gutter.current.scrollTop = e.currentTarget.scrollTop; }}
          onKeyDown={onKeyDown}
          spellCheck={false}
          autoCapitalize="off"
          autoCorrect="off"
          readOnly={running}
          aria-label={t("drone.code_label")}
          wrap="off"
        />
      </div>
      <p className="rl-help">{t("drone.code_note")}</p>
      <div className="rl-console" role="log" aria-label={t("drone.console_title")} ref={box}>
        {snap.console.length === 0 && <div className="rl-muted">{t("drone.console_empty")}</div>}
        {snap.console.map((m) => <ConsoleLine key={m.id} m={m} />)}
      </div>
    </div>
  );
}
