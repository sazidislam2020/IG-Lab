// Forward and inverse kinematics for any serial arm described by a DH table.
// Poses are { R: [9] row-major 3x3, p: [x, y, z] } in the robot base frame.

export const ident = () => ({ R: [1, 0, 0, 0, 1, 0, 0, 0, 1], p: [0, 0, 0] });

export function mul(A, B) {
  const a = A.R, b = B.R;
  const R = [
    a[0] * b[0] + a[1] * b[3] + a[2] * b[6], a[0] * b[1] + a[1] * b[4] + a[2] * b[7], a[0] * b[2] + a[1] * b[5] + a[2] * b[8],
    a[3] * b[0] + a[4] * b[3] + a[5] * b[6], a[3] * b[1] + a[4] * b[4] + a[5] * b[7], a[3] * b[2] + a[4] * b[5] + a[5] * b[8],
    a[6] * b[0] + a[7] * b[3] + a[8] * b[6], a[6] * b[1] + a[7] * b[4] + a[8] * b[7], a[6] * b[2] + a[7] * b[5] + a[8] * b[8],
  ];
  const q = B.p;
  return {
    R,
    p: [
      a[0] * q[0] + a[1] * q[1] + a[2] * q[2] + A.p[0],
      a[3] * q[0] + a[4] * q[1] + a[5] * q[2] + A.p[1],
      a[6] * q[0] + a[7] * q[1] + a[8] * q[2] + A.p[2],
    ],
  };
}

// One DH step: Rz(theta) Tz(d) Tx(a) Rx(alpha).
export function dhTransform({ a, alpha, d }, theta) {
  const ct = Math.cos(theta), st = Math.sin(theta), ca = Math.cos(alpha), sa = Math.sin(alpha);
  return {
    R: [ct, -st * ca, st * sa, st, ct * ca, -ct * sa, 0, sa, ca],
    p: [a * ct, a * st, d],
  };
}

export const col = (R, j) => [R[j], R[3 + j], R[6 + j]];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const norm = (a) => Math.hypot(a[0], a[1], a[2]);

/**
 * Frames 0..n (frame 0 = base) and the tool centre point (fingertips).
 * frames[i] is where joint i+1's axis (its z) sits.
 */
export function forward(spec, q) {
  const frames = [ident()];
  let T = frames[0];
  for (let i = 0; i < spec.dh.length; i++) {
    T = mul(T, dhTransform(spec.dh[i], q[i] + spec.dh[i].offset));
    frames.push(T);
  }
  const tool = mul(T, { R: [1, 0, 0, 0, 1, 0, 0, 0, 1], p: [0, 0, spec.gripper.length] });
  return { frames, tool };
}

/** Geometric Jacobian (6 x n): rows vx vy vz wx wy wz. */
export function jacobian(spec, fk) {
  const n = spec.dh.length;
  const p = fk.tool.p;
  const J = Array.from({ length: 6 }, () => new Array(n).fill(0));
  for (let i = 0; i < n; i++) {
    const z = col(fk.frames[i].R, 2);
    const v = cross(z, sub(p, fk.frames[i].p));
    J[0][i] = v[0]; J[1][i] = v[1]; J[2][i] = v[2];
    J[3][i] = z[0]; J[4][i] = z[1]; J[5][i] = z[2];
  }
  return J;
}

// Solve A x = b (A square) by Gaussian elimination with partial pivoting.
export function solve(A, b) {
  const n = b.length;
  const M = A.map((row, i) => [...row, b[i]]);
  for (let c = 0; c < n; c++) {
    let piv = c;
    for (let r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[piv][c])) piv = r;
    [M[c], M[piv]] = [M[piv], M[c]];
    const d = M[c][c];
    if (Math.abs(d) < 1e-14) return null;
    for (let r = 0; r < n; r++) {
      if (r === c) continue;
      const f = M[r][c] / d;
      if (f) for (let k = c; k <= n; k++) M[r][k] -= f * M[c][k];
    }
  }
  return M.map((row, i) => row[n] / row[i]);
}

function det(A) {
  const n = A.length;
  const M = A.map((r) => [...r]);
  let d = 1;
  for (let c = 0; c < n; c++) {
    let piv = c;
    for (let r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[piv][c])) piv = r;
    if (Math.abs(M[piv][c]) < 1e-15) return 0;
    if (piv !== c) { [M[c], M[piv]] = [M[piv], M[c]]; d = -d; }
    d *= M[c][c];
    for (let r = c + 1; r < n; r++) {
      const f = M[r][c] / M[c][c];
      for (let k = c; k < n; k++) M[r][k] -= f * M[c][k];
    }
  }
  return d;
}

// Orientation rows are scaled by this length so metres and radians weigh
// about the same in the solver and in the singularity measure.
const ROT_SCALE = 0.25;

/** Pose error target - current: [ex ey ez rx ry rz] (orientation scaled). */
function poseError(spec, tool, target) {
  const ep = sub(target.p, tool.p);
  let eo;
  if (spec.ikMode === "full") {
    const c = [0, 1, 2].map((j) => cross(col(tool.R, j), col(target.R, j)));
    eo = [0, 1, 2].map((k) => 0.5 * (c[0][k] + c[1][k] + c[2][k]));
  } else {
    // 5 joints: match the pointing direction, then turn the wrist roll so
    // the jaws line up as well as they can (roll about the tool axis).
    const z = col(tool.R, 2);
    eo = cross(z, col(target.R, 2));
    const roll = dot(cross(col(tool.R, 0), col(target.R, 0)), z);
    eo = eo.map((v, k) => v + 0.5 * roll * z[k]);
  }
  return [...ep, ...eo.map((v) => v * ROT_SCALE)];
}

/**
 * Manipulability sqrt(det(J^T J)). It drops to zero at a singularity, where
 * the arm loses a direction of motion (arm straight, wrist axes aligned...).
 */
export function manipulability(spec, q) {
  const J = jacobian(spec, forward(spec, q));
  const n = spec.dh.length;
  const S = J.map((row, r) => (r >= 3 ? row.map((v) => v * ROT_SCALE) : row));
  const JtJ = Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => S.reduce((s, row) => s + row[i] * row[j], 0)));
  return Math.sqrt(Math.max(0, det(JtJ)));
}

export const withinLimits = (spec, q, tol = 1e-6) =>
  q.every((v, i) => v >= spec.joints[i].min - tol && v <= spec.joints[i].max + tol);

export const clampToLimits = (spec, q) => q.map((v, i) => Math.min(spec.joints[i].max, Math.max(spec.joints[i].min, v)));

/**
 * Damped-least-squares IK from one starting guess. Joint limits are
 * respected during the search, and success is only reported when the
 * final pose really matches (1 mm, ~0.5 deg), never after silent clamping.
 */
export function ikFrom(spec, target, seed, { maxIter = 150, posTol = 1e-3, rotTol = 0.008 } = {}) {
  const n = spec.dh.length;
  let q = clampToLimits(spec, seed);
  let e = null;
  for (let it = 0; it < maxIter; it++) {
    const fk = forward(spec, q);
    e = poseError(spec, fk.tool, target);
    const ep = Math.hypot(e[0], e[1], e[2]);
    const eo = Math.hypot(e[3], e[4], e[5]) / ROT_SCALE;
    if (ep < posTol && eo < rotTol) return { q, ok: true, posErr: ep, rotErr: eo, iterations: it };
    const J = jacobian(spec, fk).map((row, r) => (r >= 3 ? row.map((v) => v * ROT_SCALE) : row));
    const lambda = 0.01 + 0.5 * Math.min(1, ep + eo * ROT_SCALE);
    // dq = J^T (J J^T + lambda^2 I)^-1 e
    const JJt = J.map((ri) => J.map((rj) => ri.reduce((s, v, k) => s + v * rj[k], 0)));
    for (let i = 0; i < 6; i++) JJt[i][i] += lambda * lambda;
    const y = solve(JJt, e);
    if (!y) break;
    let dq = Array.from({ length: n }, (_, k) => J.reduce((s, row, r) => s + row[k] * y[r], 0));
    const big = Math.max(...dq.map(Math.abs));
    if (big > 0.3) dq = dq.map((v) => (v * 0.3) / big);
    q = clampToLimits(spec, q.map((v, k) => v + dq[k]));
  }
  const fk = forward(spec, q);
  e = poseError(spec, fk.tool, target);
  const ep = Math.hypot(e[0], e[1], e[2]);
  const eo = Math.hypot(e[3], e[4], e[5]) / ROT_SCALE;
  return { q, ok: ep < posTol && eo < rotTol, posErr: ep, rotErr: eo, iterations: maxIter };
}

// Small deterministic random generator so seeds are the same every run.
function rng(seed) {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}

const angDist = (a, b) => Math.max(...a.map((v, i) => Math.abs(v - b[i])));
const wrapPi = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const sameShape = (a, b) => a.every((v, i) => Math.abs(wrapPi(v - b[i])) < 0.2);

/**
 * Every distinct joint solution for one tool pose. A real 6-axis arm
 * usually has up to 8 (shoulder front/back x elbow up/down x wrist flip);
 * joint limits remove some. Sorted nearest-first to `current`.
 */
export function ikAll(spec, target, current, { seeds = 40 } = {}) {
  const r = rng(12345);
  const tries = [current];
  for (let s = 0; s < seeds; s++) {
    tries.push(spec.joints.map((j) => j.min + (j.max - j.min) * r()));
  }
  const found = [];
  for (const seed of tries) {
    const sol = ikFrom(spec, target, seed);
    // Same arm shape if every joint matches up to whole turns (J6 at 0 or 360).
    if (sol.ok && !found.some((f) => sameShape(f.q, sol.q))) found.push(sol);
  }
  return found.sort((a, b) => angDist(a.q, current) - angDist(b.q, current));
}

/** Best (closest) solution or null. Tries the current pose first. */
export function ik(spec, target, current) {
  const near = ikFrom(spec, target, current);
  if (near.ok) return near;
  const all = ikAll(spec, target, current, { seeds: 24 });
  return all[0] || null;
}

// ---- orientation helpers (ZYX yaw-pitch-roll, as on most pendants) ----

export function rpyToR(roll, pitch, yaw) {
  const cr = Math.cos(roll), sr = Math.sin(roll), cp = Math.cos(pitch), sp = Math.sin(pitch), cy = Math.cos(yaw), sy = Math.sin(yaw);
  return [
    cy * cp, cy * sp * sr - sy * cr, cy * sp * cr + sy * sr,
    sy * cp, sy * sp * sr + cy * cr, sy * sp * cr - cy * sr,
    -sp, cp * sr, cp * cr,
  ];
}

export function rToRpy(R) {
  const pitch = Math.asin(Math.max(-1, Math.min(1, -R[6])));
  if (Math.abs(R[6]) > 0.99999) {
    // Gimbal lock: roll and yaw share an axis; report it as yaw.
    return { roll: 0, pitch, yaw: Math.atan2(-R[1], R[4]) };
  }
  return { roll: Math.atan2(R[7], R[8]), pitch, yaw: Math.atan2(R[3], R[0]) };
}

/** Tool pointing straight down, jaws closing along Y, turned by `yaw`. */
export const downR = (yaw = 0) => rpyToR(Math.PI, 0, yaw);

/** Rotate R by angle about a world axis (for world-frame jogging). */
export function rotateWorld(R, axis, angle) {
  const [x, y, z] = axis;
  const c = Math.cos(angle), s = Math.sin(angle), t = 1 - c;
  const A = [t * x * x + c, t * x * y - s * z, t * x * z + s * y, t * x * y + s * z, t * y * y + c, t * y * z - s * x, t * x * z - s * y, t * y * z + s * x, t * z * z + c];
  return mul({ R: A, p: [0, 0, 0] }, { R, p: [0, 0, 0] }).R;
}

/** Rotate R about one of its own (tool) axes. */
export function rotateLocal(R, axis, angle) {
  const [x, y, z] = axis;
  const c = Math.cos(angle), s = Math.sin(angle), t = 1 - c;
  const A = [t * x * x + c, t * x * y - s * z, t * x * z + s * y, t * x * y + s * z, t * y * y + c, t * y * z - s * x, t * x * z - s * y, t * y * z + s * x, t * z * z + c];
  return mul({ R, p: [0, 0, 0] }, { R: A, p: [0, 0, 0] }).R;
}

/** Angle between two rotations (rad). */
export function rotAngle(A, B) {
  // trace(A^T B)
  let tr = 0;
  for (let i = 0; i < 3; i++) for (let k = 0; k < 3; k++) tr += A[k * 3 + i] * B[k * 3 + i];
  return Math.acos(Math.max(-1, Math.min(1, (tr - 1) / 2)));
}

// Quaternion slerp between rotation matrices, for straight-line moves.
function rToQ(R) {
  const t = R[0] + R[4] + R[8];
  let w, x, y, z;
  if (t > 0) {
    const s = Math.sqrt(t + 1) * 2;
    w = s / 4; x = (R[7] - R[5]) / s; y = (R[2] - R[6]) / s; z = (R[3] - R[1]) / s;
  } else if (R[0] > R[4] && R[0] > R[8]) {
    const s = Math.sqrt(1 + R[0] - R[4] - R[8]) * 2;
    w = (R[7] - R[5]) / s; x = s / 4; y = (R[1] + R[3]) / s; z = (R[2] + R[6]) / s;
  } else if (R[4] > R[8]) {
    const s = Math.sqrt(1 + R[4] - R[0] - R[8]) * 2;
    w = (R[2] - R[6]) / s; x = (R[1] + R[3]) / s; y = s / 4; z = (R[5] + R[7]) / s;
  } else {
    const s = Math.sqrt(1 + R[8] - R[0] - R[4]) * 2;
    w = (R[3] - R[1]) / s; x = (R[2] + R[6]) / s; y = (R[5] + R[7]) / s; z = s / 4;
  }
  return [w, x, y, z];
}

function qToR([w, x, y, z]) {
  return [
    1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w),
    2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w),
    2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y),
  ];
}

export function slerpR(A, B, t) {
  const a = rToQ(A);
  let b = rToQ(B);
  let d = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3];
  if (d < 0) { b = b.map((v) => -v); d = -d; }
  if (d > 0.9995) {
    const q = a.map((v, i) => v + t * (b[i] - v));
    const l = Math.hypot(...q);
    return qToR(q.map((v) => v / l));
  }
  const th = Math.acos(d), s = Math.sin(th);
  const wa = Math.sin((1 - t) * th) / s, wb = Math.sin(t * th) / s;
  return qToR(a.map((v, i) => wa * v + wb * b[i]));
}

/**
 * Torque gravity puts on each joint (N*m), from the link masses and an
 * optional payload at the tool. The motors must push back with -this.
 */
export function gravityTorque(spec, fk, payloadMass = 0) {
  const n = spec.dh.length;
  const g = [0, 0, -9.81];
  const masses = [];
  for (let k = 1; k <= n; k++) {
    const a = fk.frames[k - 1].p, b = fk.frames[k].p;
    masses.push({ m: spec.linkMass[k - 1], c: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], link: k });
  }
  masses.push({ m: (spec.gripper.mass || 0) + payloadMass, c: fk.tool.p, link: n });
  const tau = new Array(n).fill(0);
  for (let j = 0; j < n; j++) {
    const z = col(fk.frames[j].R, 2), o = fk.frames[j].p;
    for (const { m, c, link } of masses) {
      if (link <= j) continue; // only links after joint j hang on it
      tau[j] += dot(cross(z, sub(c, o)), [g[0] * m, g[1] * m, g[2] * m]);
    }
  }
  return tau;
}

/** Distance of the tool from each joint axis, for payload inertia. */
export function leverArms(spec, fk) {
  return fk.frames.slice(0, spec.dh.length).map((F) => {
    const z = col(F.R, 2);
    return norm(cross(z, sub(fk.tool.p, F.p)));
  });
}

// ---- 5-axis arms: tool direction described inside the arm's own plane ----
// A 5-joint arm (base yaw + pitches + roll) can only point its tool within
// the vertical plane through its base axis. Describe orientation there:
// tilt = angle from pointing straight down toward pointing outward,
// roll = turn of the jaws about the tool axis.
function planeAxes(p) {
  const phi = Math.hypot(p[0], p[1]) < 1e-6 ? 0 : Math.atan2(p[1], p[0]);
  return { r: [Math.cos(phi), Math.sin(phi), 0], t: [-Math.sin(phi), Math.cos(phi), 0] };
}

export function planeOrientation(p, R) {
  const { r, t } = planeAxes(p);
  const z = col(R, 2);
  const tilt = Math.atan2(dot(z, r), -z[2]);
  const x0 = cross(t, z), y0 = cross(z, x0);
  const x = col(R, 0);
  return { tilt, roll: Math.atan2(dot(x, y0), dot(x, x0)) };
}

export function planeR(p, tilt, roll) {
  const { r, t } = planeAxes(p);
  const z = [0, 1, 2].map((k) => Math.sin(tilt) * r[k] - Math.cos(tilt) * (k === 2 ? 1 : 0));
  const x0 = cross(t, z), y0 = cross(z, x0);
  const c = Math.cos(roll), s = Math.sin(roll);
  const x = [0, 1, 2].map((k) => c * x0[k] + s * y0[k]);
  const y = cross(z, x);
  return [x[0], y[0], z[0], x[1], y[1], z[1], x[2], y[2], z[2]];
}
