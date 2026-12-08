// The landing page's Industrial track: the path from the kids' drone commands to the tools engineers use
// (ABB RAPID for robot arms, PX4-style MAVSDK for drones), with real programs from the labs. The snippets are
// short cuts of SAMPLE_INDUSTRIAL (src/robot/program_industrial.js) and src/drone/examples.js, copied here so
// the landing page doesn't load the lab code. Code stays in English in both languages, as in the labs.
import { useState } from "react";
import { Link } from "react-router-dom";
import { useLang } from "../../i18n/LanguageContext";

const RAPID = `MODULE PickPlace
  CONST robtarget pPick := [[380,-160,22.5],[0,1,0,0],…];
  CONST robtarget pPlace := [[200,420,22.5],[0,1,0,0],…];

  PROC main()
    MoveJ Offs(pPick, 0, 0, 80), v500, fine, tGripper;
    MoveL pPick, v100, fine, tGripper;
    SetDO doGrip, 1;
    WaitDI diGripped, 1 \\MaxTime:=2;
    MoveL Offs(pPick, 0, 0, 80), v200, fine, tGripper;
    MoveJ Offs(pPlace, 0, 0, 80), v500, fine, tGripper;
    MoveL pPlace, v100, fine, tGripper;
    SetDO doGrip, 0;
  ENDPROC
ENDMODULE`;

const TELLO = `plan = ["command", "takeoff", "forward 100",
        "cw 180", "forward 100", "land"]

for cmd in plan:
    reply = send(cmd)
    print(cmd, "->", reply)
    if reply != "ok":
        send("land")
        break

print("battery:", send("battery?"), "%")`;

const MAVSDK = `async def run():
    drone = System()
    await drone.connect(system_address="udp://:14540")
    async for health in drone.telemetry.health():
        if health.is_global_position_ok:
            break
    await drone.action.arm()
    await drone.action.takeoff()

    await drone.offboard.set_velocity_ned(VelocityNedYaw(0, 0, 0, 0))
    await drone.offboard.start()
    await drone.offboard.set_velocity_ned(VelocityNedYaw(1, 0, 0, 0))
    await asyncio.sleep(3)
    await drone.action.return_to_launch()

asyncio.run(run())`;

const PATH = [
  { key: "kids", code: "forward(100)" },
  { key: "tello", code: 'send("forward 100")' },
  { key: "ind", code: "MoveL p10, v200, fine, tGripper;" },
];

function CodeWindow({ title, code, label }) {
  return (
    <figure className="it-code" aria-label={label}>
      <figcaption className="it-code-bar">
        <span className="it-code-leds" aria-hidden="true"><i /><i /><i /></span>
        <span>{title}</span>
      </figcaption>
      <pre tabIndex={0}><code>{code}</code></pre>
    </figure>
  );
}

export default function IndustrialTrack({ days }) {
  const { t, n } = useLang();
  const [droneTab, setDroneTab] = useState("mavsdk");

  return (
    <section id="industrial" className="it" aria-labelledby="it-title">
      <div className="it-stripe" aria-hidden="true" />
      <div className="ln-wrap">
        <div className="it-head">
          <p className="it-badge">{t("landing.it_badge")}</p>
          <h2 id="it-title" className="it-h2">{t("landing.it_title")}</h2>
          <p className="it-sub">{t("landing.it_sub")}</p>
        </div>

        {/* the path really is a sequence: each step builds on the last */}
        <ol className="it-path" aria-label={t("landing.it_path_label")}>
          {PATH.map((s, i) => (
            <li key={s.key} className={`it-step it-step-${s.key}`}>
              <span className="it-step-num" aria-hidden="true">{n(i + 1)}</span>
              <div>
                <h3 className="it-h3">{t(`landing.it_p_${s.key}`)}</h3>
                <p>{t(`landing.it_p_${s.key}_d`)}</p>
                <code className="it-chip">{s.code}</code>
              </div>
            </li>
          ))}
        </ol>

        <div className="it-consoles">
          <article className="it-console" aria-labelledby="it-arm-title">
            <div className="it-console-head">
              <h3 id="it-arm-title" className="it-h3">{t("landing.it_arm_title")}</h3>
              <p>{t("landing.it_arm_text")}</p>
            </div>
            <CodeWindow title="PickPlace.mod  ·  ABB RAPID" code={RAPID} label={t("landing.it_code_label")} />
            <ul className="it-learn">
              {["it_arm_b1", "it_arm_b2", "it_arm_b3", "it_arm_b4"].map((k) => <li key={k}>{t(`landing.${k}`)}</li>)}
            </ul>
            <Link to="/simulation" className="ln-btn it-btn">{t("landing.it_arm_cta")}</Link>
          </article>

          <article className="it-console" aria-labelledby="it-drone-title">
            <div className="it-console-head">
              <h3 id="it-drone-title" className="it-h3">{t("landing.it_drone_title")}</h3>
              <p>{t("landing.it_drone_text")}</p>
            </div>
            <div className="it-tabs" role="tablist" aria-label={t("landing.it_drone_tabs")}>
              {[["mavsdk", t("landing.it_tab_mavsdk")], ["tello", t("landing.it_tab_tello")]].map(([k, label]) => (
                <button key={k} type="button" role="tab" id={`it-tab-${k}`} aria-selected={droneTab === k} aria-controls="it-drone-code"
                  className={droneTab === k ? "is-on" : ""} onClick={() => setDroneTab(k)}>
                  {label}
                </button>
              ))}
            </div>
            <div id="it-drone-code" role="tabpanel" aria-labelledby={`it-tab-${droneTab}`}>
              {droneTab === "mavsdk"
                ? <CodeWindow title="mission.py  ·  MAVSDK, async Python" code={MAVSDK} label={t("landing.it_code_label")} />
                : <CodeWindow title="first_flight.py  ·  Tello SDK" code={TELLO} label={t("landing.it_code_label")} />}
            </div>
            <ul className="it-learn">
              {["it_drone_b1", "it_drone_b2", "it_drone_b3", "it_drone_b4"].map((k) => <li key={k}>{t(`landing.${k}`)}</li>)}
            </ul>
            <Link to="/simulation/drone" className="ln-btn it-btn">{t("landing.it_drone_cta")}</Link>
          </article>
        </div>

        <div className="it-offer">
          <div>
            <h3 className="it-h3">{t("landing.it_offer_title")}</h3>
            <p>{t("landing.it_offer_text")}</p>
          </div>
          <Link to="/signup" className="ln-btn ln-btn-primary">{t("landing.it_offer_cta", { days })}</Link>
        </div>
      </div>
    </section>
  );
}
