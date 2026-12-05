// /try: a tiny graded coding task, like the real Code Lab tasks. Code runs
// in a Web Worker in this browser (see codeRunner.js), never on a server.
import { useRef, useState } from "react";
import { useLang } from "../../i18n/LanguageContext";
import { track } from "../../lib/analytics";
import { runJs, grade } from "./codeRunner";

const EXERCISES = {
  times: {
    starter: (t) => `// ${t("try.code_times_c1")}
// ${t("try.code_times_c2")}
// ${t("try.code_times_c3")}

for (let i = 1; i < 10; i++) {
  console.log("7 x " + i + " = " + 7 * i);
}
`,
    expected: Array.from({ length: 10 }, (_, k) => `7 x ${k + 1} = ${7 * (k + 1)}`),
  },
  count: {
    starter: (t) => `// ${t("try.code_count_c1")}
// ${t("try.code_count_c2")}

for (let n = 5; n >= 1; n--) {
  // ${t("try.code_count_c3")}
}
console.log("Go!");
`,
    expected: ["5", "4", "3", "2", "1", "Go!"],
  },
};

export default function CodeTaste() {
  const { t, n } = useLang();
  const [ex, setEx] = useState("times");
  const [codes, setCodes] = useState({});
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null);
  const [hint, setHint] = useState(false);
  const tracked = useRef(false);
  const code = codes[ex] ?? EXERCISES[ex].starter(t);

  const setCode = (v) => setCodes((c) => ({ ...c, [ex]: v }));

  const choose = (k) => {
    setEx(k);
    setResult(null);
    setHint(false);
  };

  const run = async () => {
    if (!tracked.current) { tracked.current = true; track("try_code"); }
    setBusy(true);
    setResult(null);
    const r = await runJs(code, 2000);
    const g = r.ok ? grade(r.out, EXERCISES[ex].expected) : null;
    setResult({ ...r, grade: g });
    setBusy(false);
  };

  const onKeyDown = (e) => {
    if (e.key === "Tab" && !e.shiftKey) {
      e.preventDefault();
      const el = e.currentTarget;
      const { selectionStart: s, selectionEnd: en } = el;
      setCode(code.slice(0, s) + "  " + code.slice(en));
      requestAnimationFrame(() => { el.selectionStart = el.selectionEnd = s + 2; });
    } else if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
      e.preventDefault();
      run();
    }
  };

  const g = result?.grade;

  return (
    <div className="try-code">
      <div className="try-seg" role="radiogroup" aria-label={t("try.code_pick")}>
        {Object.keys(EXERCISES).map((k) => (
          <button key={k} type="button" role="radio" aria-checked={ex === k} className={`try-seg-btn${ex === k ? " is-on" : ""}`} onClick={() => choose(k)}>
            {t(`try.code_${k}_title`)}
          </button>
        ))}
      </div>
      <p className="try-task"><b>{t("try.code_task")}</b> {t(`try.code_${ex}_task`)}</p>

      <label className="sr-only" htmlFor="try-editor">{t("try.code_editor")}</label>
      <textarea
        id="try-editor"
        className="try-editor"
        value={code}
        onChange={(e) => setCode(e.target.value)}
        onKeyDown={onKeyDown}
        spellCheck={false}
        autoCapitalize="off"
        autoComplete="off"
        autoCorrect="off"
        rows={10}
        wrap="off"
      />
      <div className="try-row">
        <button type="button" className="try-btn try-btn-primary" onClick={run} disabled={busy}>
          {busy ? t("try.code_running") : t("try.code_run")}
        </button>
        <button type="button" className="try-btn try-btn-ghost" onClick={() => setHint((h) => !h)} aria-expanded={hint}>{t("try.hint")}</button>
        <button type="button" className="try-btn try-btn-ghost" onClick={() => { setCode(EXERCISES[ex].starter(t)); setResult(null); }}>{t("try.reset")}</button>
      </div>
      {hint && <p className="try-hint">{t(`try.code_${ex}_hint`)}</p>}

      <div className="try-console" role="log" aria-label={t("try.code_output")}>
        {!result && <span className="try-dim">{t("try.code_output_empty")}</span>}
        {result?.out?.map((line, i) => <div key={i}>{line}</div>)}
        {result?.timeout && <div className="try-err">{t("try.code_timeout")}</div>}
        {result?.error && (
          <div className="try-err">
            {result.error === "worker" ? t("try.code_no_worker") : result.line > 0 ? t("try.code_error_line", { line: n(result.line), msg: result.error }) : result.error}
          </div>
        )}
      </div>

      {result && (
        <div className={`try-verdict ${g?.pass ? "is-pass" : "is-fail"}`} aria-live="polite">
          <b>{g?.pass ? t("try.passed") : t("try.not_yet")}</b>
          <span>
            {g?.pass
              ? t("try.code_pass_msg")
              : !g
                ? t("try.code_fix_error")
                : g.want == null
                  ? t("try.code_extra_line", { line: n(g.line), got: g.got })
                  : g.got == null
                    ? t("try.code_missing_line", { line: n(g.line), want: g.want })
                    : t("try.code_wrong_line", { line: n(g.line), want: g.want, got: g.got })}
          </span>
        </div>
      )}
      <p className="try-explain">{t("try.code_explain")}</p>
    </div>
  );
}
