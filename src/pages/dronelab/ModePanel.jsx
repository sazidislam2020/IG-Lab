// The drone lab's Tello and Industrial modes: examples, the command list, the editor and console, and each
// mode's own tools (Tello: download the program for a real Tello; Industrial: test the failsafes).
import { useState } from "react";
import { useLang } from "../../i18n/LanguageContext";
import { TELLO_EXAMPLES, INDUSTRIAL_EXAMPLES } from "../../drone/examples";
import { telloScript } from "../../drone/tello";
import { PyEditor, DroneConsole } from "./CodePanel";

const HELP = {
  tello: [
    ['send("command")', "ht_command"],
    ['send("takeoff")  send("land")', "ht_takeoff"],
    ['send("forward 100")', "ht_move"],
    ['send("cw 90")  send("ccw 90")', "ht_turn"],
    ['send("go 100 50 80 40")', "ht_go"],
    ['send("speed 50")', "ht_speed"],
    ['send("mon")', "ht_mon"],
    ['send("go 0 0 80 40 m1")', "ht_go_pad"],
    ['send("battery?")', "ht_battery"],
    ['send("height?")  send("time?")', "ht_reads"],
    ['send("mid?")', "ht_mid"],
    ['send("emergency")', "ht_emergency"],
  ],
  industrial: [
    ["drone = System()\nawait drone.connect()", "hi_connect"],
    ["async for h in drone.telemetry.health():", "hi_health"],
    ["await drone.action.arm()", "hi_arm"],
    ["await drone.action.set_takeoff_altitude(2.0)\nawait drone.action.takeoff()", "hi_takeoff"],
    ["await drone.action.land()  hold()  return_to_launch()", "hi_land"],
    ["await drone.offboard.set_velocity_ned(\n    VelocityNedYaw(n, e, d, yaw))", "hi_velocity"],
    ["await drone.offboard.set_position_ned(\n    PositionNedYaw(n, e, d, yaw))", "hi_position"],
    ["VelocityBodyYawspeed(fwd, right, down, yawspeed)", "hi_body"],
    ["await drone.offboard.start()  stop()", "hi_offboard"],
    ["telemetry.position_velocity_ned()", "hi_pv"],
    ["telemetry.battery()  in_air()  armed()\nflight_mode()  heading()", "hi_streams"],
    ["await drone.gripper.release(1)  grab(1)", "hi_gripper"],
    ["asyncio.create_task(f())  gather()  sleep()", "hi_tasks"],
    ["task.cancel()  except asyncio.CancelledError:", "hi_cancel"],
  ],
};

const EXAMPLES = { tello: TELLO_EXAMPLES, industrial: INDUSTRIAL_EXAMPLES };

/** Save the program as a .py file for a real Tello. */
function download(code) {
  const blob = new Blob([telloScript(code)], { type: "text/x-python" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "tello_flight.py";
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export default function ModePanel({ mode, code, setCode, snap, lab }) {
  const { t, n } = useLang();
  const [showHelp, setShowHelp] = useState(false);
  const [example, setExample] = useState(EXAMPLES[mode][0].id);
  const running = snap.running;
  const ex = EXAMPLES[mode].find((e) => e.id === example) ? example : EXAMPLES[mode][0].id;

  return (
    <div className="rl-stack">
      <p className="rl-help">{t(`drone.${mode}_note`)}</p>
      {mode === "industrial" && (
        <p className="rl-help">
          <a href="https://mavsdk.mavlink.io/main/en/python/" target="_blank" rel="noreferrer">{t("drone.docs_link")}</a>
        </p>
      )}

      <div className="rl-row rl-wrap">
        <label className="dl-label" htmlFor="dl-example">{t("drone.examples")}</label>
        <select id="dl-example" className="rl-select" value={ex} onChange={(e) => setExample(e.target.value)} disabled={running}>
          {EXAMPLES[mode].map((e) => <option key={e.id} value={e.id}>{t(`drone.ex_${e.id}`)}</option>)}
        </select>
        <button className="rl-btn rl-btn-small" disabled={running} onClick={() => setCode(EXAMPLES[mode].find((e) => e.id === ex).code)}>
          {t("drone.ex_load")}
        </button>
        <button className="rl-btn rl-btn-small rl-btn-ghost" onClick={() => setShowHelp((v) => !v)} aria-expanded={showHelp}>
          {showHelp ? t("drone.help_hide") : t("drone.help_show")}
        </button>
      </div>
      {showHelp && (
        <dl className="rl-cmdhelp dl-cmdhelp dl-cmdhelp-wide">
          {HELP[mode].map(([k, v]) => (
            <div key={v}><dt><code>{k}</code></dt><dd>{t(`drone.${v}`)}</dd></div>
          ))}
        </dl>
      )}

      <PyEditor code={code} setCode={setCode} running={running} label={t("drone.code_label")} />
      <DroneConsole snap={snap} />

      {mode === "tello" && snap.tello && (
        <div className="rl-card dl-tools">
          <b className="rl-subhead">{t("drone.tello_state")}</b>
          <div className="dl-flags">
            <span className={`dl-flag ${snap.tello.sdk ? "is-on" : ""}`}>{t("drone.tello_sdk")}: {t(snap.tello.sdk ? "drone.on" : "drone.off")}</span>
            <span className={`dl-flag ${snap.tello.mon ? "is-on" : ""}`}>{t("drone.tello_mon")}: {t(snap.tello.mon ? "drone.on" : "drone.off")}</span>
            <span className="dl-flag">{t("drone.tello_pad")}: {snap.tello.pad || "–"}</span>
          </div>
          <b className="rl-subhead">{t("drone.tello_real")}</b>
          <p className="rl-help">{t("drone.tello_export_note")}</p>
          <div><button className="rl-btn rl-btn-small" onClick={() => download(code)}>{t("drone.tello_export")}</button></div>
        </div>
      )}

      {mode === "industrial" && snap.ned && (
        <div className="rl-card dl-tools">
          <b className="rl-subhead">{t("drone.inject_title")}</b>
          <p className="rl-help">{t("drone.inject_note")}</p>
          <div className="rl-row rl-wrap">
            {[30, 20, 12].map((v) => (
              <button key={v} className="rl-btn rl-btn-small" onClick={() => lab.inject(`batt${v}`)}>{t("drone.inject_batt", { v: n(v) })}</button>
            ))}
            <button className={`rl-btn rl-btn-small ${snap.ned.wind ? "rl-btn-primary" : ""}`} aria-pressed={snap.ned.wind} onClick={() => lab.inject("wind")}>
              {t(snap.ned.wind ? "drone.inject_wind_off" : "drone.inject_wind_on")}
            </button>
          </div>
          <p className="rl-help">{t("drone.fence_note")}</p>
        </div>
      )}
    </div>
  );
}
