// One-tap demo programs for the /try robot arm (the 5-axis servo arm).
// Each demo is a list of steps: { q: joint angles (rad), grip: jaw gap (m),
// dur: seconds, grab?/drop?: block events, fine?: part of a drawn path }.
// Poses come from the real inverse kinematics, so what the learner sees is
// what the lab's controller would do.
import { SERVO_5, RAD } from "../../robot/specs.js";
import { ik, forward, downR } from "../../robot/kinematics.js";

export const SPEC = SERVO_5;
export const OPEN = SPEC.gripper.maxOpen;
export const BLOCK = 0.02; // block edge, m
export const PICK_AT = [0.14, 0.06];
export const PLACE_AT = [0.14, -0.06];
export const START = SPEC.readyDeg.map((d) => d * RAD);

const deg = (arr) => arr.map((d) => d * RAD);

function solve(p, seed) {
  const yaw = Math.atan2(p[1], p[0]);
  const r = ik(SPEC, { p, R: downR(yaw) }, seed);
  return r ? r.q : null;
}

/** Tool tip position in mm for joint angles q (rad). */
export function toolMm(q) {
  return forward(SPEC, q).tool.p.map((v) => v * 1000);
}

function pick(from) {
  const hi = 0.06, lo = BLOCK / 2 + 0.002;
  const [px, py] = PICK_AT, [dx, dy] = PLACE_AT;
  const a1 = solve([px, py, hi], from);
  const a2 = a1 && solve([px, py, lo], a1);
  const b1 = a2 && solve([dx, dy, hi], a1);
  const b2 = b1 && solve([dx, dy, lo + 0.001], b1);
  if (!b2) return null;
  return [
    { q: a1, grip: OPEN, dur: 1.1 },
    { q: a2, grip: OPEN, dur: 0.8 },
    { q: a2, grip: BLOCK - 0.002, dur: 0.5, grab: true },
    { q: a1, grip: BLOCK - 0.002, dur: 0.7 },
    { q: b1, grip: BLOCK - 0.002, dur: 1.1 },
    { q: b2, grip: BLOCK - 0.002, dur: 0.7 },
    { q: b2, grip: OPEN, dur: 0.4, drop: true },
    { q: b1, grip: OPEN, dur: 0.6 },
    { q: START, grip: OPEN, dur: 1.1 },
  ];
}

function wave() {
  const up = deg([0, 0, -20, 0, 0]);
  const steps = [{ q: up, grip: OPEN, dur: 1.0 }];
  for (let i = 0; i < 3; i++) {
    steps.push({ q: deg([25, 0, -20, 45, 40]), grip: OPEN * 0.3, dur: 0.45 });
    steps.push({ q: deg([-25, 0, -20, -45, -40]), grip: OPEN, dur: 0.45 });
  }
  steps.push({ q: up, grip: OPEN, dur: 0.45 });
  steps.push({ q: START, grip: OPEN, dur: 1.0 });
  return steps;
}

function square(from) {
  const z = 0.012;
  const c = [[0.1, -0.04], [0.1, 0.04], [0.16, 0.04], [0.16, -0.04], [0.1, -0.04]];
  const above = solve([c[0][0], c[0][1], 0.05], from);
  if (!above) return null;
  const steps = [{ q: above, grip: OPEN, dur: 1.0 }];
  let seed = solve([c[0][0], c[0][1], z], above);
  if (!seed) return null;
  steps.push({ q: seed, grip: OPEN, dur: 0.6, penDown: true });
  const N = 12;
  for (let e = 0; e < 4; e++) {
    for (let k = 1; k <= N; k++) {
      const s = k / N;
      const p = [c[e][0] + (c[e + 1][0] - c[e][0]) * s, c[e][1] + (c[e + 1][1] - c[e][1]) * s, z];
      const q = solve(p, seed);
      if (!q) return null;
      seed = q;
      steps.push({ q, grip: OPEN, dur: 0.09, fine: true });
    }
  }
  steps.push({ q: above, grip: OPEN, dur: 0.6, penUp: true });
  steps.push({ q: START, grip: OPEN, dur: 1.0 });
  return steps;
}

export const DEMOS = { pick, wave, square };

/** Smooth start and stop between two poses. */
export const ease = (s) => s * s * (3 - 2 * s);
