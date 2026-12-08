// Pieces both program languages (Kids and Industrial) share: the code editor and the controller console.
import { useEffect, useRef } from "react";
import { useLang } from "../../i18n/LanguageContext";

export function CodeEditor({ code, setCode, running, current, label }) {
  const gutter = useRef(null);
  const lines = code.split("\n").length;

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
    <div className={`rl-editor ${running ? "is-running" : ""}`}>
      <div className="rl-gutter" ref={gutter} aria-hidden="true">
        {Array.from({ length: lines }, (_, i) => (
          <div key={i} className={i + 1 === current ? "is-current" : ""}>{i + 1}</div>
        ))}
      </div>
      <textarea
        value={code}
        onChange={(e) => setCode(e.target.value)}
        onScroll={(e) => { if (gutter.current) gutter.current.scrollTop = e.currentTarget.scrollTop; }}
        onKeyDown={onKeyDown}
        spellCheck={false}
        readOnly={running}
        aria-label={label}
        wrap="off"
      />
    </div>
  );
}

/** Controller messages. A message with a key is shown in the student's language. */
export function ControllerConsole({ snap }) {
  const { t } = useLang();
  const box = useRef(null);
  useEffect(() => {
    // scroll only the console box (scrollIntoView would move the whole page)
    if (box.current) box.current.scrollTop = box.current.scrollHeight;
  }, [snap.console.length]);

  const text = (m) => {
    if (!m.key) return m.text;
    const msg = t(`robot.${m.key}`, m.vars || undefined);
    return m.vars && m.vars.line != null ? t("robot.at_line", { line: m.vars.line, msg }) : msg;
  };

  return (
    <div className="rl-console" role="log" aria-label={t("robot.console_label")} ref={box}>
      {snap.console.length === 0 && <div className="rl-muted">{t("robot.console_empty")}</div>}
      {snap.console.map((m, i) => (
        <div key={i} className={`rl-msg rl-msg-${m.kind}`}>
          <span>{m.t.toFixed(1)}s</span> {text(m)}
        </div>
      ))}
    </div>
  );
}
