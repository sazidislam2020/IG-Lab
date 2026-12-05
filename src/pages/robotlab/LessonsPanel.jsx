import { useEffect, useState } from "react";
import { LESSONS, lessonGoal } from "../../robot/lessons";
import { SAMPLE_PROGRAMS } from "../../robot/program";
import { TasterLock } from "./TasterBanner";

const storeKey = (userId, armId) => `robotlab.done.${userId || "anon"}.${armId}`;

// taster: only the first lesson is open (the Robot Lab free taste).
export default function LessonsPanel({ lab, snap, userId, onOpenTab, taster = false }) {
  const armId = snap.armId;
  const [done, setDone] = useState(() => new Set(JSON.parse(localStorage.getItem(storeKey(userId, armId)) || "[]")));
  const [active, setActive] = useState(() => (taster ? LESSONS[0].id : LESSONS.find((l) => !done.has(l.id))?.id || LESSONS[0].id));

  // Check the open lesson's goal on every snapshot (~10 per second).
  const lesson = LESSONS.find((l) => l.id === active) || LESSONS[0];
  const locked = taster && LESSONS.indexOf(lesson) > 0;
  let met = false;
  if (!locked) {
    try { met = lesson.check(lab); } catch { met = false; }
  }
  useEffect(() => {
    if (!met || done.has(lesson.id)) return;
    const next = new Set(done);
    next.add(lesson.id);
    setDone(next);
    localStorage.setItem(storeKey(userId, armId), JSON.stringify([...next]));
    lab.log(`Lesson done: ${lesson.title}`, "ok");
  }, [met, lesson, done, userId, armId, lab]);

  const idx = LESSONS.indexOf(lesson);
  const loadProgram = (name) => {
    localStorage.setItem(`robotlab.program.${armId}`, SAMPLE_PROGRAMS[name](lab.spec));
    onOpenTab("program");
  };

  return (
    <div className="rl-stack">
      <div className="rl-progress" aria-label={`${done.size} of ${LESSONS.length} lessons done`}>
        {LESSONS.map((l, i) => (
          <button
            key={l.id}
            className={`rl-dot ${done.has(l.id) ? "is-done" : ""} ${l.id === active ? "is-on" : ""} ${taster && i > 0 ? "is-locked" : ""}`}
            onClick={() => setActive(l.id)}
            title={l.title}
            aria-label={`${l.title}${done.has(l.id) ? " (done)" : ""}${taster && i > 0 ? " (locked)" : ""}`}
          />
        ))}
        <span className="rl-muted">{done.size} of {LESSONS.length} done</span>
      </div>

      <article className="rl-lesson">
        <p className="rl-lesson-n">Lesson {idx + 1}</p>
        <h2>{lesson.title}</h2>
        {locked && <TasterLock what="lesson" />}
        {!locked && lesson.body.map((p, i) => <p key={i}>{p}</p>)}
        {!locked && (<>
        <div className="rl-try">
          <h3>Try this</h3>
          <p>{lesson.tryThis}</p>
          {lesson.id === "movel" && <button className="rl-btn rl-btn-small" onClick={() => loadProgram("square")}>Open the Square program</button>}
          {lesson.id === "pick" && <button className="rl-btn rl-btn-small" onClick={() => loadProgram("pick")}>Open the Pick program</button>}
          {lesson.id === "stack" && <button className="rl-btn rl-btn-small" onClick={() => loadProgram("stack")}>Open the Stack program</button>}
          {(lesson.id === "speed" || lesson.id === "pid" || lesson.id === "fk") && <button className="rl-btn rl-btn-small" onClick={() => onOpenTab("data")}>Open Data</button>}
          {(lesson.id === "joints" || lesson.id === "ik" || lesson.id === "solutions") && <button className="rl-btn rl-btn-small" onClick={() => onOpenTab("jog")}>Open Jog</button>}
        </div>
        <div className={`rl-goal ${done.has(lesson.id) ? "is-done" : ""}`} aria-live="polite">
          <span className="rl-goal-mark" aria-hidden="true">{done.has(lesson.id) ? "✓" : ""}</span>
          <div>
            <b>{done.has(lesson.id) ? "Done" : "Goal"}</b>
            <p>{lessonGoal(lesson, lab.spec)}</p>
          </div>
        </div>
        </>)}
        <div className="rl-row">
          <button className="rl-btn" disabled={idx === 0} onClick={() => setActive(LESSONS[idx - 1].id)}>Previous</button>
          <button className="rl-btn rl-btn-primary" disabled={idx === LESSONS.length - 1} onClick={() => setActive(LESSONS[idx + 1].id)}>Next lesson</button>
        </div>
      </article>
      <p className="rl-help">Progress is saved for each arm on this device. Lessons work on both arms; try them on the other one to compare.</p>
    </div>
  );
}
