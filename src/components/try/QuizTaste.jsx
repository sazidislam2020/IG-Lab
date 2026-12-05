// /try: a one-minute sample lesson (what a servo is) with a drawing you can
// move, then a 3-question quiz graded on the spot, with points.
import { useRef, useState } from "react";
import { useLang } from "../../i18n/LanguageContext";
import { track } from "../../lib/analytics";

const QUIZ = [
  { id: "q1", options: ["a", "b", "c"], answer: "a" },
  { id: "q2", options: ["a", "b", "c"], answer: "b" },
  { id: "q3", options: ["a", "b", "c"], answer: "b" },
];
const POINTS = 10;

function ServoPicture({ angle, t, n }) {
  const cx = 160, cy = 118, R = 70, L = 58;
  const a = (angle * Math.PI) / 180;
  const hx = cx + L * Math.cos(a), hy = cy - L * Math.sin(a);
  const ms = 0.5 + (angle / 180) * 2;
  const px = 40, scale = 80; // 80 px per ms
  const tick = (deg) => {
    const r = (deg * Math.PI) / 180;
    return { x: cx + (R + 12) * Math.cos(r), y: cy - (R + 12) * Math.sin(r) };
  };
  return (
    <svg className="try-svg" viewBox="0 0 320 232" role="img" aria-label={t("try.quiz_svg_label", { deg: n(angle), ms: n(ms.toFixed(1)) })}>
      <path d={`M ${cx - R} ${cy} A ${R} ${R} 0 0 1 ${cx + R} ${cy}`} fill="none" stroke="currentColor" strokeOpacity="0.35" strokeDasharray="4 5" />
      {[0, 90, 180].map((d) => {
        const p = tick(d);
        return <text key={d} x={p.x} y={p.y + 4} textAnchor="middle" fontSize="13" fill="currentColor" opacity="0.8">{n(d)}°</text>;
      })}
      {/* servo body with mounting tabs */}
      <rect x="96" y={cy} width="128" height="10" rx="2" fill="#3a3d44" />
      <rect x="112" y={cy} width="96" height="52" rx="6" fill="#2f6fd6" />
      <text x={cx} y={cy + 33} textAnchor="middle" fontSize="13" fill="#ffffff" fontWeight="600">{t("try.quiz_svg_servo")}</text>
      {/* horn and the link it turns */}
      <line x1={cx} y1={cy} x2={hx} y2={hy} stroke="#ff6b2b" strokeWidth="9" strokeLinecap="round" />
      <circle cx={cx} cy={cy} r="9" fill="#151515" stroke="#ff6b2b" strokeWidth="3" />
      <circle cx={hx} cy={hy} r="5" fill="#151515" />
      {/* control pulse, repeats every 20 ms */}
      <text x="40" y="186" fontSize="13" fill="currentColor" opacity="0.8">{t("try.quiz_svg_pulse", { ms: n(ms.toFixed(1)) })}</text>
      <polyline
        points={`${px - 16},222 ${px},222 ${px},198 ${px + ms * scale},198 ${px + ms * scale},222 ${px + 3 * scale},222`}
        fill="none"
        stroke="#22c55e"
        strokeWidth="2.5"
      />
      <line x1={px} y1="227" x2={px + 3 * scale} y2="227" stroke="currentColor" strokeOpacity="0.3" />
      {[0, 1, 2, 3].map((k) => (
        <text key={k} x={px + k * scale} y="231" fontSize="10" textAnchor="middle" fill="currentColor" opacity="0.6">{n(k)}</text>
      ))}
    </svg>
  );
}

export default function QuizTaste() {
  const { t, n } = useLang();
  const [angle, setAngle] = useState(45);
  const [picked, setPicked] = useState({});
  const tracked = useRef(false);
  const score = QUIZ.reduce((s, q) => s + (picked[q.id] === q.answer ? POINTS : 0), 0);
  const answered = Object.keys(picked).length;

  const choose = (q, o) => {
    if (picked[q.id]) return;
    if (!tracked.current) { tracked.current = true; track("try_quiz"); }
    setPicked((p) => ({ ...p, [q.id]: o }));
  };

  return (
    <div className="try-quiz">
      <article className="try-lesson">
        <p className="try-q-n">{t("try.quiz_lesson_tag")}</p>
        <h3>{t("try.quiz_lesson_title")}</h3>
        <p>{t("try.quiz_p1")}</p>
        <div className="try-figure">
          <ServoPicture angle={angle} t={t} n={n} />
          <label className="try-label" htmlFor="try-servo">{t("try.quiz_slider", { deg: n(angle) })}</label>
          <input id="try-servo" type="range" min="0" max="180" step="1" value={angle} onChange={(e) => setAngle(Number(e.target.value))} aria-valuetext={t("try.deg_value", { v: n(angle) })} />
        </div>
        <p>{t("try.quiz_p2")}</p>
        <p>{t("try.quiz_p3")}</p>
      </article>

      <section className="try-quizbox" aria-labelledby="try-quiz-h">
        <h3 id="try-quiz-h">{t("try.quiz_title")}</h3>
        <ol className="try-quizlist">
          {QUIZ.map((q) => {
            const p = picked[q.id];
            return (
              <li key={q.id}>
                <fieldset>
                  <legend>{t(`try.quiz_${q.id}`)}</legend>
                  <div className="try-options">
                    {q.options.map((o) => {
                      const state = !p ? "" : o === q.answer ? " is-right" : o === p ? " is-wrong" : " is-dim";
                      return (
                        <button key={o} type="button" className={`try-option${state}`} onClick={() => choose(q, o)} disabled={!!p} aria-pressed={p === o}>
                          {t(`try.quiz_${q.id}_${o}`)}
                          {p && o === q.answer && <span className="sr-only"> ({t("try.correct")})</span>}
                        </button>
                      );
                    })}
                  </div>
                  {p && (
                    <p className={`try-feedback ${p === q.answer ? "is-pass" : "is-fail"}`} aria-live="polite">
                      <b>{p === q.answer ? t("try.quiz_plus", { n: n(POINTS) }) : t("try.quiz_zero")}</b> {t(`try.quiz_${q.id}_why`)}
                    </p>
                  )}
                </fieldset>
              </li>
            );
          })}
        </ol>
        <div className="try-score" aria-live="polite">
          <span>{t("try.quiz_score", { s: n(score), total: n(QUIZ.length * POINTS) })}</span>
          {answered === QUIZ.length && (
            <>
              <b>{score === QUIZ.length * POINTS ? t("try.quiz_full") : t("try.quiz_done")}</b>
              <button type="button" className="try-btn try-btn-ghost" onClick={() => setPicked({})}>{t("try.quiz_again")}</button>
            </>
          )}
        </div>
      </section>
      <p className="try-explain">{t("try.quiz_explain")}</p>
    </div>
  );
}
