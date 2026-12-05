// /try: a spreadsheet taste. Ten students' marks and three questions,
// answered with a real formula that is checked on the spot.
import { useRef, useState } from "react";
import { useLang } from "../../i18n/LanguageContext";
import { track } from "../../lib/analytics";
import { COLS, ROWS, FIRST_ROW, FUNCS, QUESTIONS, evaluate } from "./sheet";

const RANGE_RE = /\(\s*[A-Da-d]\s*(\d+)\s*:\s*[A-Da-d]\s*(\d+)/;

function withFunc(f, func) {
  const m = /^=?\s*[A-Za-z]*\s*\((.*)\)\s*$/.exec(f.trim());
  const inner = m ? m[1].split(/[,;]/)[0].trim() : "B2:B11";
  return func === "COUNTIF" ? `=COUNTIF(${inner}, ">=80")` : `=${func}(${inner})`;
}

function withCol(f, col) {
  if (!RANGE_RE.test(f)) return `=SUM(${col}2:${col}11)`;
  return f.replace(RANGE_RE, (_, a, b) => `(${col}${a}:${col}${b}`);
}

export default function DataTaste() {
  const { t, n } = useLang();
  const [qi, setQi] = useState(0);
  const [formulas, setFormulas] = useState(() => QUESTIONS.map((q) => q.start));
  const [checked, setChecked] = useState({});
  const tracked = useRef(false);
  const q = QUESTIONS[qi];
  const f = formulas[qi];
  const res = evaluate(f);
  const verdict = checked[qi];

  const setF = (v) => {
    setFormulas((all) => all.map((x, i) => (i === qi ? v : x)));
    setChecked((c) => ({ ...c, [qi]: undefined }));
  };

  const check = () => {
    if (!tracked.current) { tracked.current = true; track("try_data"); }
    const ok = !res.error && Math.abs(res.value - q.answer) < 0.01;
    setChecked((c) => ({ ...c, [qi]: ok ? "pass" : "fail" }));
  };

  const fmt = (v) => n(v);
  const inRange = (col, r) => !res.error && res.col === col && r >= res.rows[0] && r <= res.rows[1];
  const passed = Object.values(checked).filter((v) => v === "pass").length;

  return (
    <div className="try-data">
      <div className="try-sheet-wrap">
        <table className="try-sheet">
          <caption className="sr-only">{t("try.data_caption")}</caption>
          <thead>
            <tr>
              <th aria-hidden="true" />
              {COLS.map((c) => <th key={c} scope="col" className="try-colhead">{c}</th>)}
            </tr>
            <tr>
              <th className="try-rownum" scope="row">1</th>
              <th scope="col">{t("try.data_col_name")}</th>
              <th scope="col">{t("try.data_col_maths")}</th>
              <th scope="col">{t("try.data_col_science")}</th>
              <th scope="col">{t("try.data_col_english")}</th>
            </tr>
          </thead>
          <tbody>
            {ROWS.map((row, i) => {
              const r = FIRST_ROW + i;
              return (
                <tr key={r}>
                  <th className="try-rownum" scope="row">{r}</th>
                  {row.map((v, k) => (
                    <td key={k} className={`${k ? "num" : ""}${inRange(COLS[k], r) ? " is-sel" : ""}`}>
                      {k ? fmt(v) : t(`try.name_${v}`)}
                    </td>
                  ))}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="try-q">
        <p className="try-q-n">{t("try.data_q_of", { i: n(qi + 1), total: n(QUESTIONS.length) })}</p>
        <p className="try-q-text">{t(`try.data_${q.id}`)}</p>
        <label className="try-label" htmlFor="try-formula">{t("try.data_formula")}</label>
        <input
          id="try-formula"
          className="try-formula"
          value={f}
          onChange={(e) => setF(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter") check(); }}
          spellCheck={false}
          autoCapitalize="characters"
          autoComplete="off"
          autoCorrect="off"
        />
        <div className="try-chips" role="group" aria-label={t("try.data_functions")}>
          {FUNCS.map((fn) => (
            <button key={fn} type="button" className="try-chip" onClick={() => setF(withFunc(f, fn))}>{fn}</button>
          ))}
        </div>
        <div className="try-chips" role="group" aria-label={t("try.data_columns")}>
          {COLS.slice(1).map((c, k) => (
            <button key={c} type="button" className="try-chip" onClick={() => setF(withCol(f, c))}>
              {c} · {t(["try.data_col_maths", "try.data_col_science", "try.data_col_english"][k])}
            </button>
          ))}
        </div>
        <p className="try-result" aria-live="polite">
          {res.error ? <span className="try-err">{t(`try.data_err_${res.error}`)}</span> : <>{t("try.data_result")} <b>{fmt(res.value)}</b></>}
        </p>
        <div className="try-row">
          <button type="button" className="try-btn try-btn-primary" onClick={check}>{t("try.check")}</button>
          {qi > 0 && <button type="button" className="try-btn try-btn-ghost" onClick={() => setQi(qi - 1)}>{t("try.previous")}</button>}
          {qi < QUESTIONS.length - 1 && (
            <button type="button" className="try-btn try-btn-ghost" onClick={() => setQi(qi + 1)}>{t("try.next_question")}</button>
          )}
        </div>
        {verdict && (
          <div className={`try-verdict ${verdict === "pass" ? "is-pass" : "is-fail"}`} aria-live="polite">
            <b>{verdict === "pass" ? t("try.correct") : t("try.not_yet")}</b>
            <span>{verdict === "pass" ? t(`try.data_${q.id}_ok`) : t(`try.data_${q.id}_hint`)}</span>
          </div>
        )}
        {passed === QUESTIONS.length && <p className="try-small">{t("try.data_all_done")}</p>}
      </div>
      <p className="try-explain">{t("try.data_explain")}</p>
    </div>
  );
}
