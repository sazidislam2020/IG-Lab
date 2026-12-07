// After enrolling: the congratulation card with confetti, then the free features one at a time, each in a gift
// box the student taps open (like opening a crate in a game). Esc or Skip closes it; reduced motion is respected.
import { useEffect, useMemo, useRef, useState } from "react";
import { useLang } from "../../i18n/LanguageContext";
import { courseGifts } from "../../lib/coursePages";
import { CongratsCard } from "./CourseBits";
import Icon from "../Icon";
import "./course.css";

function Confetti({ seed }) {
  const bits = useMemo(
    () => Array.from({ length: 70 }, (_, i) => ({
      left: Math.random() * 100,
      delay: Math.random() * 0.8,
      dur: 2.2 + Math.random() * 1.8,
      rot: Math.random() * 360,
      hue: ["#FF5A1F", "#FACC15", "#22C55E", "#3B82F6", "#A855F7", "#EC4899"][i % 6],
      w: 6 + Math.random() * 6,
    })),
    // a new burst for each seed
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [seed],
  );
  return (
    <div className="cc-confetti" aria-hidden="true">
      {bits.map((b, i) => (
        <span key={i} style={{ left: `${b.left}%`, animationDelay: `${b.delay}s`, animationDuration: `${b.dur}s`,
          background: b.hue, width: b.w, height: b.w * 0.45, transform: `rotate(${b.rot}deg)` }} />
      ))}
    </div>
  );
}

export default function EnrollCelebration({ course, page, name, onClose, onStart, cardOnly = false }) {
  const { t, n } = useLang();
  const gifts = useMemo(() => courseGifts(course, page, t, n), [course, page, t, n]);
  const [phase, setPhase] = useState("card"); // card | gift
  const [i, setI] = useState(0);
  const [open, setOpen] = useState(false);
  const dialogRef = useRef(null);
  const last = i === gifts.length - 1;

  useEffect(() => {
    const onKey = (e) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    const prev = document.activeElement;
    dialogRef.current?.querySelector("button")?.focus();
    return () => { window.removeEventListener("keydown", onKey); prev?.focus?.(); };
  }, [onClose]);

  useEffect(() => { dialogRef.current?.querySelector(".cc-primary, .cc-crate")?.focus(); }, [phase, i, open]);

  const next = () => { setOpen(false); setI((v) => v + 1); };
  const gift = gifts[i];

  return (
    <div className="cc-overlay" role="dialog" aria-modal="true" aria-label={t("course.open_gifts")} ref={dialogRef}>
      <Confetti seed={phase === "card" ? "card" : `${i}-${open}`} />
      {!cardOnly && <button type="button" className="cc-skip" onClick={onClose}>{t("course.skip")}</button>}

      {phase === "card" && (
        <div className="cc-stage cc-pop">
          <CongratsCard course={course} page={page} name={name} />
          {cardOnly ? (
            <button type="button" className="cc-primary" onClick={onClose}>{t("course.close")}</button>
          ) : gifts.length > 0 ? (
            <button type="button" className="cc-primary" onClick={() => setPhase("gift")}>
              <Icon name="award" size={16} /> {t("course.open_gifts")}
            </button>
          ) : (
            <button type="button" className="cc-primary" onClick={onStart}>{t("course.start_learning")}</button>
          )}
        </div>
      )}

      {phase === "gift" && gift && (
        <div className="cc-stage" key={i}>
          <p className="cc-count">{t("course.gift_count", { i: n(i + 1), n: n(gifts.length) })}</p>
          {!open ? (
            <>
              <button type="button" className="cc-crate cc-drop" onClick={() => setOpen(true)} aria-label={t("course.gift_hint")}>
                <span className="cc-lid" />
                <span className="cc-box"><span className="cc-ribbon" /></span>
              </button>
              <p className="cc-hint">{t("course.gift_hint")}</p>
            </>
          ) : (
            <>
              <div className="cc-reveal">
                <span className="cc-rays" aria-hidden="true" />
                <div className="cc-gift cc-pop">
                  <span className="cc-gift-icon" aria-hidden="true"><Icon name={gift.icon} size={30} /></span>
                  <h3 className="cc-gift-title">{gift.title}</h3>
                  {gift.text && <p className="cc-gift-text">{gift.text}</p>}
                </div>
              </div>
              <button type="button" className="cc-primary" onClick={last ? onStart : next}>
                {last ? t("course.start_learning") : t("course.next_gift")} <Icon name="arrowRight" size={15} />
              </button>
            </>
          )}
          <div className="cc-dots" aria-hidden="true">
            {gifts.map((_, k) => <span key={k} className={k < i || (k === i && open) ? "on" : ""} />)}
          </div>
        </div>
      )}
    </div>
  );
}
