// The drone lab: a 3D room, a drone students program in Python, and eight missions from
// "take off and land" to an obstacle course. Part of the Robot Lab (feature robot_lab).
// taster: free members get Fly, Code and mission 1; missions 2 to 8 show a lock.
import { useEffect, useRef, useState, useCallback } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../../contexts/AuthContext";
import { useTheme } from "../../contexts/ThemeContext";
import { useLang } from "../../i18n/LanguageContext";
import { MISSIONS } from "../../drone/missions";
import MachineSwitch from "../robotlab/MachineSwitch";
import { TasterBanner } from "../robotlab/TasterBanner";
import Icon from "../../components/Icon";
import MissionsPanel from "./MissionsPanel";
import CodePanel from "./CodePanel";
import FlyPanel from "./FlyPanel";
import "../robotlab/robotlab.css";
import "./dronelab.css";

const TABS = ["missions", "code", "fly"];
const codeKey = (id) => `dronelab.code.${id}`;
const doneKey = (userId) => `dronelab.done.${userId || "anon"}`;
const loadCode = (id) => localStorage.getItem(codeKey(id)) ?? MISSIONS.find((m) => m.id === id)?.starter ?? "";

export default function DroneLab({ taster = false }) {
  const { profile, isAdmin, isTeacher } = useAuth();
  const { colors: c, isDark } = useTheme();
  const { t, n } = useLang();
  const host = useRef(null);
  const labRef = useRef(null);
  const stageRef = useRef(null);
  const [snap, setSnap] = useState(null);
  const [loadError, setLoadError] = useState(false);
  const [tab, setTab] = useState("missions");
  const [missionId, setMissionId] = useState(() => {
    const saved = localStorage.getItem("dronelab.mission");
    return taster || !MISSIONS.some((m) => m.id === saved) ? MISSIONS[0].id : saved;
  });
  const [code, setCode] = useState(() => loadCode(missionId));
  const [done, setDone] = useState(() => new Set(JSON.parse(localStorage.getItem(doneKey(profile?.id)) || "[]")));
  const [justDone, setJustDone] = useState(false);

  useEffect(() => {
    let alive = true;
    let lab = null;
    (async () => {
      try {
        const { DroneLab: Lab } = await import("../../drone/lab.js");
        if (!alive || !host.current) return;
        lab = new Lab(host.current, missionId, (s) => setSnap(s));
        labRef.current = lab;
        if (import.meta.env.DEV) window.__droneLab = lab; // for testing in the browser console
      } catch (e) {
        console.error(e);
        if (alive) setLoadError(true);
      }
    })();
    return () => {
      alive = false;
      if (lab) lab.dispose();
      labRef.current = null;
    };
    // the lab is built once; mission changes go through lab.setMission
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    localStorage.setItem(codeKey(missionId), code);
  }, [code, missionId]);

  const chooseMission = useCallback(
    (id) => {
      if (taster && id !== MISSIONS[0].id) return;
      setMissionId(id);
      localStorage.setItem("dronelab.mission", id);
      setCode(loadCode(id));
      setJustDone(false);
      labRef.current?.setMission(id);
    },
    [taster]
  );

  // a finished mission is saved once, and celebrated in the panel
  const missionDone = !!snap?.missionDone && snap.missionId === missionId;
  useEffect(() => {
    if (!missionDone || done.has(missionId)) return;
    const next = new Set(done);
    next.add(missionId);
    setDone(next);
    setJustDone(true);
    localStorage.setItem(doneKey(profile?.id), JSON.stringify([...next]));
  }, [missionDone, missionId, done, profile?.id]);

  // on a phone the page scrolls: close the keyboard and bring the room into view to watch the flight
  const showStage = () => {
    if (!window.matchMedia("(max-width: 900px)").matches) return;
    document.activeElement?.blur?.();
    const stage = stageRef.current;
    if (!stage) return;
    const page = stage.closest(".rl");
    if (!page) return;
    const header = page.querySelector(".rl-top")?.offsetHeight || 0;
    page.scrollTo({ top: page.scrollTop + stage.getBoundingClientRect().top - page.getBoundingClientRect().top - header, behavior: "smooth" });
  };

  const lab = labRef.current;
  const back = isAdmin ? "/admin" : isTeacher ? "/teacher" : "/dashboard";
  const status = !snap ? "dim" : snap.running ? "running" : snap.state;
  const tone = { running: "accent", flying: "accent", spinup: "accent", landing: "accent", crashed: "danger", landed: "ok", dim: "dim" }[status];
  const vars = {
    "--rl-bg": c.bg, "--rl-surface": c.surface, "--rl-card": c.card, "--rl-border": c.border, "--rl-border-strong": c.borderLight,
    "--rl-txt": c.txt, "--rl-txt2": c.txtSec, "--rl-dim": c.txtDim, "--rl-input": c.input, "--rl-hover": c.hover,
  };
  const banner = snap?.crash
    ? { tone: "danger", text: t("drone.err_crash", { what: t(`drone.crash_${snap.crash}`) }) }
    : snap?.warning
      ? { tone: "warn", text: t(`drone.${snap.warning}`) }
      : null;

  return (
    <div className={`rl dl ${isDark ? "rl-dark" : "rl-light"}`} style={vars}>
      <header className="rl-top">
        <Link to={back} className="rl-back">{t("drone.back")}</Link>
        <h1 className="rl-title">{t("drone.title")}</h1>
        <MachineSwitch current="drone" />
        <span className={`rl-status rl-tone-${tone}`} aria-live="polite">{snap ? t(`drone.st_${status}`) : "…"}</span>
        {snap?.running ? (
          <button className="rl-btn rl-btn-danger" onClick={() => lab?.stop()}>{t("drone.stop")}</button>
        ) : (
          <button className="rl-btn rl-btn-primary" disabled={!lab} onClick={() => { setTab((x) => (x === "fly" ? "code" : x)); showStage(); lab?.run(code); }}>
            <Icon name="play" size={14} /> {t("drone.run")}
          </button>
        )}
      </header>
      {taster && <TasterBanner text="drone.taster_banner" />}

      <div className="rl-main">
        <section className="rl-stage" ref={stageRef}>
          <div ref={host} className="rl-canvas" aria-label={t("drone.canvas_label")} />
          {loadError && <div className="rl-banner rl-banner-danger">{t("drone.webgl_err")}</div>}
          {!snap && !loadError && <div className="dl-loading">{t("drone.loading")}</div>}
          {banner && (
            <div className={`rl-banner rl-banner-${banner.tone}`}>
              <span>{banner.text}</span>
              {snap.crash && <button className="rl-btn rl-btn-light" onClick={() => lab?.reset()}>{t("drone.reset")}</button>}
            </div>
          )}
          {snap && (
            <div className="rl-readout dl-readout" aria-label={t("drone.title")}>
              <span>x</span><b>{n(snap.x)}</b><em>cm</em>
              <span>y</span><b>{n(snap.y)}</b><em>cm</em>
              <span>{t("drone.r_height")}</span><b>{n(snap.z)}</b><em>cm</em>
              <span>{t("drone.r_heading")}</span><b>{n(snap.heading)}</b><em>°</em>
              <span>{t("drone.r_speed")}</span><b>{n(snap.speed)}</b><em>cm/s</em>
              <span>{t("drone.r_battery")}</span>
              <b className={snap.battery < 20 ? "dl-low" : ""}>{n(snap.battery)}</b><em>%</em>
            </div>
          )}
          {snap && (
            <div className="rl-viewtools">
              <button className={`rl-chip ${snap.follow ? "is-on" : ""}`} aria-pressed={snap.follow} onClick={() => lab?.setFollow(!snap.follow)}>{t("drone.follow")}</button>
              <button className={`rl-chip ${snap.trail ? "is-on" : ""}`} aria-pressed={snap.trail} onClick={() => lab?.setTrail(!snap.trail)}>{t("drone.trail")}</button>
              <button className="rl-chip" onClick={() => lab?.view.resetCamera()}>{t("drone.reset_view")}</button>
              <button className="rl-chip" disabled={snap.running} onClick={() => lab?.reset()}>{t("drone.reset")}</button>
            </div>
          )}
        </section>

        <aside className="rl-panel">
          <nav className="rl-tabs" role="tablist">
            {TABS.map((x) => (
              <button key={x} role="tab" aria-selected={tab === x} className={`rl-tab ${tab === x ? "is-on" : ""}`} onClick={() => setTab(x)}>
                {t(`drone.tab_${x}`)}
              </button>
            ))}
          </nav>
          <div className="rl-panel-body">
            {!snap || !lab ? (
              <p className="rl-muted">{t("drone.loading")}</p>
            ) : tab === "missions" ? (
              <MissionsPanel
                missionId={missionId}
                onChoose={chooseMission}
                done={done}
                snap={snap}
                justDone={justDone && missionDone}
                taster={taster}
                onStarter={() => { setCode(MISSIONS.find((m) => m.id === missionId).starter); setTab("code"); }}
                onOpenCode={() => setTab("code")}
              />
            ) : tab === "code" ? (
              <CodePanel code={code} setCode={setCode} snap={snap} missionId={missionId} />
            ) : (
              <FlyPanel lab={lab} snap={snap} onUseCode={(text) => { setCode(text); setTab("code"); }} />
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
