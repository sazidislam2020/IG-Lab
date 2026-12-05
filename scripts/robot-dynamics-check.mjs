// Node check of the robot controller: tracking, settling, MoveL straightness, overload.
import { INDUSTRIAL_6, SERVO_5, RAD, DEG } from "../src/robot/specs.js";
import { Robot } from "../src/robot/robot.js";
import { forward, downR } from "../src/robot/kinematics.js";

function run(robot, seconds) {
  let maxErr = 0;
  for (let t = 0; t < seconds; t += 0.001) {
    robot.step();
    if (robot.busy) maxErr = Math.max(maxErr, ...robot.q.map((v, i) => Math.abs(v - robot.qRef[i])));
  }
  return maxErr;
}
const fmt = (q) => q.map((v) => (v * DEG).toFixed(1)).join(",");

for (const spec of [INDUSTRIAL_6, SERVO_5]) {
  const r = new Robot(spec);
  r.speed = 1;
  const ready = spec.readyDeg.map((d) => d * RAD);
  const res = r.moveJ(ready);
  const err = run(r, (res.T || 0) + 1.0);
  console.log(`${spec.id} MoveJ home->ready T=${res.T?.toFixed(2)}s maxTrackErr=${(err * DEG).toFixed(2)}deg settled=${r.settled} q=[${fmt(r.q)}] fault=${r.fault?.message || "-"} warn=${r.warning || "-"}`);

  // MoveL: straight line 15 cm (industrial) / 6 cm (servo) sideways, tool down
  const d = spec.kind === "servo" ? 0.06 : 0.15;
  const startP = spec.kind === "servo" ? [0.17, -0.03, 0.05] : [0.35, -0.07, 0.15];
  const target = { p: [startP[0], startP[1] + d, startP[2]], R: downR(0) };
  // first a joint move to the start of the line, tool pointing down
  const ml0 = r.moveL({ p: startP, R: downR(0) });
  if (ml0.error) console.log(spec.id, "move to line start:", ml0.error);
  run(r, (ml0.T || 0) + 0.8);
  const s2 = forward(spec, r.q).tool.p;
  const ml = r.moveL(target);
  if (ml.error) { console.log(spec.id, "MoveL error:", ml.error); continue; }
  let dev = 0;
  for (let t = 0; t < ml.T + 0.8; t += 0.001) {
    r.step();
    const p = forward(spec, r.q).tool.p;
    // distance from line s2 -> target
    const ab = [0, 1, 2].map((k) => target.p[k] - s2[k]);
    const ap = [0, 1, 2].map((k) => p[k] - s2[k]);
    const L2 = ab.reduce((s, v) => s + v * v, 0);
    const u = Math.max(0, Math.min(1, ap.reduce((s, v, k) => s + v * ab[k], 0) / L2));
    dev = Math.max(dev, Math.hypot(...ap.map((v, k) => v - ab[k] * u)));
  }
  const endErr = Math.hypot(...forward(spec, r.q).tool.p.map((v, k) => v - target.p[k]));
  console.log(`${spec.id} MoveL ${d * 1000}mm T=${ml.T.toFixed(2)}s maxDeviationFromLine=${(dev * 1000).toFixed(2)}mm endErr=${(endErr * 1000).toFixed(2)}mm`);

  // Overload: payload far above rating, controller not told
  const r2 = new Robot(spec);
  r2.setPose(ready);
  r2.payload = spec.payloadMax * 5;
  run(r2, 2);
  console.log(`${spec.id} payload x5 hold: fault=${r2.fault?.message || "-"} warn=${r2.warning || "-"} sag=[${fmt(r2.q.map((v, i) => v - ready[i]))}]`);
  const r3 = new Robot(spec);
  r3.setPose(ready);
  r3.payload = spec.payloadMax;
  run(r3, 2);
  console.log(`${spec.id} rated payload hold: fault=${r3.fault?.message || "-"} warn=${r3.warning || "-"} sag=[${fmt(r3.q.map((v, i) => v - ready[i]))}]`);
}
