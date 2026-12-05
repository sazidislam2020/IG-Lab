// Motion planning: joint moves (MoveJ) and straight-line moves (MoveL),
// both with trapezoidal velocity profiles (accelerate, cruise, brake).
import { forward, ikFrom, slerpR, rotAngle, withinLimits, planeOrientation, planeR } from "./kinematics.js";

/**
 * Trapezoidal profile over a path parameter s in [0, 1], given the fastest
 * the parameter may change (V, 1/s) and accelerate (A, 1/s^2). Short moves
 * never reach full speed and become triangular.
 */
export function profile(V, A) {
  if (!(V > 0) || !(A > 0)) return { T: 0, at: () => ({ s: 1, sd: 0, sdd: 0 }) };
  let ta, vp, T;
  if (V * V / A >= 1) {
    ta = Math.sqrt(1 / A); vp = A * ta; T = 2 * ta; // triangular
  } else {
    ta = V / A; vp = V; T = 1 / V + ta;
  }
  const at = (t) => {
    if (t <= 0) return { s: 0, sd: 0, sdd: 0 };
    if (t >= T) return { s: 1, sd: 0, sdd: 0 };
    if (t < ta) return { s: 0.5 * A * t * t, sd: A * t, sdd: A };
    if (t > T - ta) { const r = T - t; return { s: 1 - 0.5 * A * r * r, sd: A * r, sdd: -A }; }
    return { s: 0.5 * A * ta * ta + vp * (t - ta), sd: vp, sdd: 0 };
  };
  return { T, ta, vp, at };
}

/**
 * MoveJ: every joint starts and stops together. The slowest joint (relative
 * to its own speed and acceleration limits) sets the pace for all of them.
 * speed is the override, 0..1 (acceleration scales with its square).
 */
export function planJoint(spec, q0, q1, speed = 1) {
  if (!withinLimits(spec, q1)) {
    const i = q1.findIndex((v, k) => v < spec.joints[k].min - 1e-6 || v > spec.joints[k].max + 1e-6);
    return { error: `${spec.joints[i].name} target is outside its limits` };
  }
  const dq = q1.map((v, i) => v - q0[i]);
  let V = Infinity, A = Infinity;
  dq.forEach((d, i) => {
    const ad = Math.abs(d);
    if (ad < 1e-9) return;
    V = Math.min(V, (spec.joints[i].vmax * speed) / ad);
    A = Math.min(A, (spec.joints[i].amax * speed * speed) / ad);
  });
  if (V === Infinity) return { type: "J", T: 0, at: () => ({ q: q1.slice(), qd: q1.map(() => 0) }) };
  const pr = profile(V, A);
  return {
    type: "J",
    T: pr.T,
    at(t) {
      const { s, sd } = pr.at(t);
      return { q: q0.map((v, i) => v + dq[i] * s), qd: dq.map((d) => d * sd) };
    },
  };
}

const INTERP_DT = 0.008; // 125 Hz path interpolation, like a real controller

/**
 * MoveL: the tool centre travels a straight line and turns smoothly to the
 * new orientation. Joint angles are solved along the whole path before the
 * arm moves, so an unreachable point, a joint limit or a singularity is
 * reported up front instead of halfway through the move.
 */
export function planLinear(spec, q0, target, speed = 1) {
  const start = forward(spec, q0).tool;
  const dp = [0, 1, 2].map((k) => target.p[k] - start.p[k]);
  const L = Math.hypot(...dp);
  // 5-axis arms blend tilt and roll inside the arm's plane (see planeR);
  // 6-axis arms blend the full orientation (quaternion slerp).
  const planar = spec.ikMode !== "full";
  const o0 = planar ? planeOrientation(start.p, start.R) : null;
  const o1 = planar ? planeOrientation(target.p, target.R) : null;
  if (planar) {
    // shortest way round for the roll
    let d = o1.roll - o0.roll;
    while (d > Math.PI) d -= 2 * Math.PI;
    while (d < -Math.PI) d += 2 * Math.PI;
    o1.roll = o0.roll + d;
  }
  const ang = planar ? Math.max(Math.abs(o1.tilt - o0.tilt), Math.abs(o1.roll - o0.roll)) : rotAngle(start.R, target.R);
  const lin = spec.linear;
  let V = Infinity, A = Infinity;
  if (L > 1e-6) { V = Math.min(V, (lin.vmax * speed) / L); A = Math.min(A, (lin.amax * speed * speed) / L); }
  if (ang > 1e-4) { V = Math.min(V, (lin.wmax * speed) / ang); A = Math.min(A, (lin.wamax * speed * speed) / ang); }
  if (V === Infinity) {
    // Nothing to do in Cartesian space, but the 5-axis arm may still need to roll.
    const sol = ikFrom(spec, target, q0);
    if (!sol.ok) return { error: "That pose can't be reached" };
    return planJoint(spec, q0, sol.q, speed);
  }
  const pr = profile(V, A);
  const n = Math.max(2, Math.ceil(pr.T / INTERP_DT) + 1);
  const samples = [];
  const path = [];
  let q = q0.slice();
  for (let k = 0; k < n; k++) {
    const t = Math.min(pr.T, k * INTERP_DT);
    const { s } = pr.at(t);
    const p = start.p.map((v, i) => v + dp[i] * s);
    const R = planar
      ? planeR(p, o0.tilt + (o1.tilt - o0.tilt) * s, o0.roll + (o1.roll - o0.roll) * s)
      : slerpR(start.R, target.R, s);
    const pose = { p, R };
    const sol = ikFrom(spec, pose, q, { maxIter: 40, posTol: 1e-4, rotTol: 1e-3 });
    if (!sol.ok) {
      return { error: `Straight line blocked at ${Math.round(s * 100)}% of the path: the arm can't reach that point (or a joint limit is in the way)` };
    }
    if (k > 0) {
      for (let i = 0; i < q.length; i++) {
        const v = Math.abs(sol.q[i] - q[i]) / INTERP_DT;
        if (v > spec.joints[i].vmax * 1.05) {
          return {
            error: `Near a singularity at ${Math.round(s * 100)}% of the path: ${spec.joints[i].name} would have to turn at ${Math.round((v * 180) / Math.PI)} deg/s. Lower the speed or use MOVEJ.`,
            singular: true,
          };
        }
      }
    }
    q = sol.q;
    samples.push(q);
    path.push(pose.p);
  }
  const T = (n - 1) * INTERP_DT;
  return {
    type: "L",
    T,
    path,
    at(t) {
      const x = Math.max(0, Math.min(n - 1, t / INTERP_DT));
      const k = Math.min(n - 2, Math.floor(x));
      const f = x - k;
      const a = samples[k], b = samples[k + 1];
      return { q: a.map((v, i) => v + (b[i] - v) * f), qd: a.map((v, i) => (t >= T ? 0 : (b[i] - v) / INTERP_DT)) };
    },
  };
}
