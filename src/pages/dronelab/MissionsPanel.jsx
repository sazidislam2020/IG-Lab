import { MISSIONS } from "../../drone/missions";
import { useLang } from "../../i18n/LanguageContext";
import { TasterLock } from "../robotlab/TasterBanner";

export default function MissionsPanel({ missionId, onChoose, done, snap, justDone, taster, onStarter, onOpenCode }) {
  const { t, n } = useLang();
  const idx = Math.max(0, MISSIONS.findIndex((m) => m.id === missionId));
  const m = MISSIONS[idx];
  const isDone = done.has(m.id);
  const locked = (i) => taster && i > 0;
  // what is still missing, once a program has run this mission
  const hint = !isDone && snap.missionId === m.id && snap.missing && snap.missing !== "need_run" && !snap.running ? snap.missing : null;

  return (
    <div className="rl-stack">
      <div className="rl-progress" aria-label={t("drone.progress", { done: n(done.size), total: n(MISSIONS.length) })}>
        {MISSIONS.map((x, i) => (
          <button
            key={x.id}
            className={`rl-dot ${done.has(x.id) ? "is-done" : ""} ${x.id === m.id ? "is-on" : ""} ${locked(i) ? "is-locked" : ""}`}
            onClick={() => onChoose(x.id)}
            disabled={locked(i)}
            title={t(`drone.m_${x.id}_title`)}
            aria-label={`${t("drone.mission_n", { n: n(i + 1) })}: ${t(`drone.m_${x.id}_title`)}${done.has(x.id) ? ` (${t("drone.done")})` : ""}`}
          />
        ))}
        <span className="rl-muted">{t("drone.progress", { done: n(done.size), total: n(MISSIONS.length) })}</span>
      </div>

      <article className="rl-lesson">
        <p className="rl-lesson-n">
          {t("drone.mission_n", { n: n(idx + 1) })} · {t(`drone.concept_${m.concept}`)}
        </p>
        <h2>{t(`drone.m_${m.id}_title`)}</h2>
        <p>{t(`drone.m_${m.id}_body`)}</p>
        <div className="rl-row rl-wrap">
          <button className="rl-btn rl-btn-small" onClick={onStarter}>{t("drone.open_starter")}</button>
          <button className="rl-btn rl-btn-small rl-btn-ghost" onClick={onOpenCode}>{t("drone.open_code")}</button>
        </div>
        <div className={`rl-goal ${isDone ? "is-done" : ""}`} aria-live="polite">
          <span className="rl-goal-mark" aria-hidden="true">{isDone ? "✓" : ""}</span>
          <div>
            <b>{justDone ? t("drone.complete") : isDone ? t("drone.done") : t("drone.goal")}</b>
            <p>{t(`drone.m_${m.id}_goal`)}</p>
            {hint && <p className="dl-hint">{t(`drone.${hint}`)}</p>}
            {!isDone && !hint && <p className="rl-muted">{t("drone.need_run")}</p>}
          </div>
        </div>
        <div className="rl-row">
          <button className="rl-btn" disabled={idx === 0} onClick={() => onChoose(MISSIONS[idx - 1].id)}>{t("drone.prev")}</button>
          <button className="rl-btn rl-btn-primary" disabled={idx === MISSIONS.length - 1 || locked(idx + 1)} onClick={() => onChoose(MISSIONS[idx + 1].id)}>
            {t("drone.next")}
          </button>
        </div>
      </article>
      {taster && <TasterLock what="mission" />}
      <p className="rl-help">{t("drone.saved")}</p>
    </div>
  );
}
