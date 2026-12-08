// Drone flight model for the drone lab. Units are metres, seconds and radians inside; students
// see centimetres and degrees. Frame: x forward from the home pad, y to the left, z up.
//
// Commands set a target pose; a velocity controller with limited acceleration flies there, so
// the drone speeds up, slows down and tilts like a real one. Moves are measured from the last
// target (not from where the drone drifted to), so a square of four forward() calls closes.

export const SIM_DT = 1 / 120;
export const DRONE_R = 0.17; // radius over the propellers
const TAKEOFF_Z = 1.0;
const MIN_FLY_Z = 0.1;
const MAX_ACC = 2.2; // m/s^2
const MAX_CLIMB = 0.8; // m/s
const VEL_MAX = 3; // m/s, the fastest velocity command
const YAW_RATE = (100 * Math.PI) / 180; // rad/s
const G = 9.81;
export const ITEM = 0.1; // boxes and parcels are 10 cm cubes
const HANG = 0.12; // a carried box hangs this far under the drone's centre
const PICK_Z = 0.45; // pick() works from 45 cm high or lower
const PICK_R = 0.15; // and with the box within 15 cm of straight below
const BREAK_Z = 0.75; // dropped from higher than this (drone height), a box breaks

const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

export class DroneError extends Error {
  constructor(key, vars) {
    super(key);
    this.key = key; // i18n key in drone.*
    this.vars = vars;
  }
}

export class Sim {
  constructor(world) {
    this.reset(world);
  }

  reset(world) {
    this.world = world;
    const home = world.home || [0, 0];
    this.p = [home[0], home[1], 0];
    this.v = [0, 0, 0];
    this.yaw = 0;
    this.target = { p: this.p.slice(), yaw: 0 };
    this.state = "landed"; // landed | spinup | flying | landing | crashed
    this.spin = 0; // motor speed 0..1 (for the propellers)
    this.speed = 0.5; // m/s for horizontal moves
    this.battery = 100;
    this.autoLandAt = 10; // % (the Industrial autopilot runs its own failsafes and sets this lower)
    this.velCmd = null; // [vx, vy, vz] m/s in the room frame: velocity control instead of a target point
    this.wind = [0, 0]; // m/s
    this.maxClimb = MAX_CLIMB;
    this.time = 0;
    this.wait = 0;
    this.job = null; // { resolve, reject, kind }
    this.crash = null;
    this.warning = "";
    this.tilt = [0, 0]; // pitch, roll for drawing
    // things to carry: the parcel starts on the hook; boxes stand on the floor until pick()
    const item = (id, color, p, held) => ({ id, color, held, p, v: [0, 0, 0], broke: false, onPad: null, dropZ: 0 });
    this.items = [];
    if (world.parcel) this.items.push(item("parcel", "brown", [this.p[0], this.p[1], -HANG], true));
    for (let i = 1; i <= (world.parcels || 0); i++) this.items.push(item(`parcel${i}`, "brown", [this.p[0], this.p[1], -HANG], true));
    for (const b of world.items || []) {
      const it = item(b.id, b.color, [b.p[0], b.p[1], ITEM / 2], false);
      it.onPad = this.padAt(b.p[0], b.p[1])?.id || null;
      this.items.push(it);
    }
    this.events = { maxZ: 0, flew: false, markers: [], hoops: [], landings: [], byCode: false, crashed: false };
    this.trail = [];
    this.prev = this.p.slice();
  }

  get flying() {
    return this.state === "flying" || this.state === "spinup" || this.state === "landing";
  }

  /** The parcel (mission 6), or null. */
  get parcel() {
    return this.items.find((i) => i.id === "parcel") || null;
  }

  /** What the drone is carrying, or null. */
  get held() {
    return this.items.find((i) => i.held) || null;
  }

  get busy() {
    return !!this.job;
  }

  // ---------------- commands (each returns a promise that settles when the move is done)
  start(kind, fn) {
    if (this.state === "crashed") return Promise.reject(new DroneError("err_crashed"));
    if (this.job) return Promise.reject(new DroneError("err_busy"));
    return new Promise((resolve, reject) => {
      this.job = { kind, resolve, reject };
      try {
        fn();
      } catch (e) {
        this.job = null;
        reject(e);
      }
    });
  }

  needFlying() {
    if (this.state === "landed") throw new DroneError("err_on_ground");
  }

  takeoff() {
    return this.start("takeoff", () => {
      if (this.state !== "landed") throw new DroneError("err_already_flying");
      if (this.battery < 8) throw new DroneError("err_battery_empty");
      this.state = "spinup";
      this.wait = 0.6;
      this.target = { p: [this.p[0], this.p[1], TAKEOFF_Z], yaw: this.yaw };
      this.events.flew = true;
    });
  }

  land() {
    return this.start("land", () => {
      if (this.state === "landed") throw new DroneError("err_on_ground");
      this.state = "landing";
      this.target = { p: [this.target.p[0], this.target.p[1], 0], yaw: this.target.yaw };
    });
  }

  /** Move in the drone's own frame: dx forward, dy left, dz up (metres). */
  move(dx, dy, dz) {
    return this.start("move", () => {
      this.needFlying();
      const c = Math.cos(this.target.yaw), s = Math.sin(this.target.yaw);
      const t = this.target.p;
      this.setTarget([t[0] + c * dx - s * dy, t[1] + s * dx + c * dy, t[2] + dz]);
    });
  }

  /** Fly to a point in room coordinates, relative to the home pad (metres). */
  flyTo(x, y, z) {
    return this.start("move", () => {
      this.needFlying();
      const h = this.world.home || [0, 0];
      this.setTarget([h[0] + x, h[1] + y, z]);
    });
  }

  setTarget(p) {
    this.warning = "";
    if (p[2] < MIN_FLY_Z) {
      p[2] = MIN_FLY_Z;
      this.warning = "warn_too_low";
    }
    this.target = { p, yaw: this.target.yaw };
  }

  turn(rad) {
    return this.start("turn", () => {
      this.needFlying();
      this.target = { p: this.target.p.slice(), yaw: this.target.yaw + rad };
    });
  }

  hover(seconds) {
    return this.start("hover", () => {
      this.wait = Math.max(0, seconds);
    });
  }

  /** Hook the box straight below: from 45 cm high or lower, nothing already carried. */
  pick() {
    return this.start("pick", () => {
      this.needFlying();
      if (this.held) throw new DroneError("err_holding");
      const below = this.items.find((i) => !i.held && i.p[2] <= ITEM / 2 + 0.01 && Math.hypot(i.p[0] - this.p[0], i.p[1] - this.p[1]) <= PICK_R);
      if (!below) throw new DroneError("err_nothing_below");
      if (this.p[2] > PICK_Z) throw new DroneError("err_pick_high", { max: 40 }); // 45 inside, so a small wobble at 40 is fine
      below.held = true;
      below.onPad = null;
      this.wait = 0.5;
    });
  }

  drop() {
    return this.start("drop", () => {
      const it = this.held;
      if (!it) throw new DroneError("err_no_parcel");
      it.held = false;
      it.p = [this.p[0], this.p[1], this.p[2] - HANG];
      it.v = this.v.slice();
      it.dropZ = this.p[2];
      this.wait = 0.3;
    });
  }

  setSpeed(mps) {
    this.speed = clamp(mps, 0.1, 1.0);
  }

  // ---------------- commands without a job (the Industrial autopilot: they are accepted at once, and the
  // program reads telemetry to see when the drone gets there, as with a real autopilot)
  cmdTakeoff(alt) {
    this.velCmd = null;
    if (this.state === "landed") {
      this.state = "spinup";
      this.wait = 0.6;
    }
    this.target = { p: [this.p[0], this.p[1], alt], yaw: this.yaw };
    this.events.flew = true;
  }

  cmdLand() {
    this.velCmd = null;
    if (this.state === "landed" || this.state === "crashed") return;
    this.state = "landing";
    this.target = { p: [this.p[0], this.p[1], 0], yaw: this.yaw };
  }

  /** Hover where the drone is now. */
  cmdHold() {
    this.velCmd = null;
    if (this.state === "landing") this.state = "flying";
    const p = this.p.slice();
    if (p[2] < MIN_FLY_Z) p[2] = MIN_FLY_Z;
    this.target = { p, yaw: this.yaw };
  }

  /** Fly to p (room frame, metres) and turn to yaw (radians). */
  cmdPosition(p, yaw) {
    this.velCmd = null;
    if (this.state === "landing") this.state = "flying";
    this.setTarget(p.slice());
    this.target.yaw = yaw;
  }

  /** Fly at velocity v (room frame, m/s) and turn to yaw (radians). */
  cmdVelocity(v, yaw) {
    if (this.state === "landing") this.state = "flying";
    this.velCmd = v.slice();
    this.target.yaw = yaw;
  }

  /** Stop whatever the drone is doing and hover where it is (the program was stopped). */
  halt(reason) {
    this.velCmd = null;
    if (this.job) {
      const j = this.job;
      this.job = null;
      j.reject(reason);
    }
    if (this.state === "flying" || this.state === "landing") {
      this.state = "flying";
      this.target = { p: this.p.slice(), yaw: this.yaw };
      if (this.target.p[2] < MIN_FLY_Z) this.target.p[2] = MIN_FLY_Z;
    }
  }

  finish() {
    const j = this.job;
    this.job = null;
    if (j) j.resolve();
  }

  // ---------------- sensors (student units)
  heightCm() {
    return Math.round(this.p[2] * 100);
  }

  positionCm() {
    const h = this.world.home || [0, 0];
    return [Math.round((this.p[0] - h[0]) * 100), Math.round((this.p[1] - h[1]) * 100)];
  }

  headingDeg() {
    return Math.round((((this.yaw * 180) / Math.PI) % 360 + 360) % 360) % 360;
  }

  /** Distance from the drone's nose to the first thing straight ahead, in cm (500 if nothing). */
  distanceAheadCm() {
    const d = [Math.cos(this.yaw), Math.sin(this.yaw)];
    let best = 5;
    for (const b of this.solidBoxes()) {
      const t = rayBox(this.p, d, b);
      if (t != null && t < best) best = t;
    }
    const r = this.world.room;
    for (const [axis, lo, hi] of [[0, r.x[0], r.x[1]], [1, r.y[0], r.y[1]]]) {
      if (Math.abs(d[axis]) < 1e-6) continue;
      const t = ((d[axis] > 0 ? hi : lo) - this.p[axis]) / d[axis];
      if (t > 0 && t < best) best = t;
    }
    return Math.max(0, Math.round((best - DRONE_R) * 100));
  }

  colorBelow() {
    if (!this.flying && this.state !== "landed") return "none";
    if (this.p[2] > 2.0) return "none";
    // a box on the floor shows its own colour
    const box = this.items.find((i) => !i.held && i.p[2] <= ITEM / 2 + 0.01 && Math.hypot(i.p[0] - this.p[0], i.p[1] - this.p[1]) <= PICK_R);
    if (box) return box.color;
    const pad = this.padAt(this.p[0], this.p[1]);
    return pad ? pad.color : "none";
  }

  padAt(x, y) {
    for (const pad of this.world.pads || []) {
      if (Math.hypot(x - pad.p[0], y - pad.p[1]) <= pad.r) return pad;
    }
    return null;
  }

  solidBoxes() {
    const out = [...(this.world.boxes || [])];
    for (const h of this.world.hoops || []) out.push(...hoopPosts(h));
    return out;
  }

  // ---------------- physics step
  step(dt) {
    this.time += dt;
    const prev = this.p.slice();

    if (this.state === "crashed") {
      // tumble to the floor
      if (this.p[2] > 0.04) {
        this.v[2] -= G * dt;
        for (let k = 0; k < 3; k++) this.p[k] += this.v[k] * dt;
        if (this.p[2] < 0.04) { this.p[2] = 0.04; this.v = [0, 0, 0]; }
      }
      this.spin = Math.max(0, this.spin - dt * 2);
      this.stepItems(dt);
      return;
    }

    // motors and battery
    const motorsOn = this.state !== "landed";
    this.spin = clamp(this.spin + (motorsOn ? dt * 2.5 : -dt * 1.5), 0, 1);
    if (motorsOn) {
      const sp = Math.hypot(this.v[0], this.v[1], this.v[2]);
      this.battery = Math.max(0, this.battery - dt * (0.22 + 0.12 * sp));
      if (this.battery < this.autoLandAt && this.state === "flying" && this.job?.kind !== "land") {
        this.autoLand();
      }
    }

    if (this.state === "spinup") {
      this.wait -= dt;
      if (this.wait <= 0) this.state = "flying";
    }

    if (this.state === "flying" || this.state === "landing") this.control(dt);

    // hold timers (hover, pick, drop)
    if (this.job && (this.job.kind === "hover" || this.job.kind === "pick" || this.job.kind === "drop")) {
      this.wait -= dt;
      if (this.wait <= 0) this.finish();
    }

    this.stepItems(dt);
    this.events.maxZ = Math.max(this.events.maxZ, this.p[2]);
    this.checkWorld(prev);
    if (this.time - (this.lastTrail || 0) > 0.05 && this.flying) {
      this.lastTrail = this.time;
      this.trail.push(this.p.slice());
      if (this.trail.length > 1200) this.trail.shift();
    }
  }

  control(dt) {
    const t = this.target.p;
    const e = [t[0] - this.p[0], t[1] - this.p[1], t[2] - this.p[2]];
    const landing = this.state === "landing";
    // desired velocity: proportional to the error, limited, slower near the floor when landing
    const eh = Math.hypot(e[0], e[1]);
    const vh = Math.min(this.speed, Math.sqrt(2 * MAX_ACC * 0.7 * eh), eh * 2.2);
    const vdes = eh > 1e-6 ? [(e[0] / eh) * vh, (e[1] / eh) * vh, 0] : [0, 0, 0];
    const climb = landing ? 0.45 : this.maxClimb;
    vdes[2] = clamp(e[2] * 2.2, -climb, climb);
    if (landing && this.p[2] < 0.25) vdes[2] = -0.2; // touch down at a steady, gentle speed
    if (this.velCmd && !landing) {
      // velocity control: fly at the commanded speed (limited), never into the floor
      const [vx, vy, vz] = this.velCmd;
      const h = Math.hypot(vx, vy), k = h > VEL_MAX ? VEL_MAX / h : 1;
      vdes[0] = vx * k;
      vdes[1] = vy * k;
      vdes[2] = clamp(vz, -1.0, 1.5);
      if (this.p[2] <= MIN_FLY_Z) vdes[2] = Math.max(vdes[2], 0);
      this.target.p = this.p.slice();
    }
    const acc = [0, 0, 0];
    for (let k = 0; k < 3; k++) acc[k] = clamp((vdes[k] - this.v[k]) * 4, -MAX_ACC, MAX_ACC);
    // wind pushes the drone (air drag towards the wind's speed), with slow gusts
    if (this.wind[0] || this.wind[1]) {
      const gust = 1 + 0.35 * Math.sin(this.time * 0.9) + 0.15 * Math.sin(this.time * 2.3 + 2);
      for (let k = 0; k < 2; k++) acc[k] += 0.6 * (this.wind[k] * gust - this.v[k]);
    }
    // a little air: a slow wobble so hovering looks alive (small, so moves still close)
    const w = 0.04 * Math.sin(this.time * 1.7) + 0.03 * Math.sin(this.time * 2.9 + 1);
    acc[0] += w * 0.3;
    acc[1] += w * 0.3;
    for (let k = 0; k < 3; k++) {
      this.v[k] += acc[k] * dt;
      this.p[k] += this.v[k] * dt;
    }
    // tilt follows acceleration in the body frame (for drawing)
    const c = Math.cos(this.yaw), s = Math.sin(this.yaw);
    const fwd = acc[0] * c + acc[1] * s, left = -acc[0] * s + acc[1] * c;
    this.tilt[0] += (clamp(fwd / G, -0.35, 0.35) - this.tilt[0]) * Math.min(1, dt * 10);
    this.tilt[1] += (clamp(left / G, -0.35, 0.35) - this.tilt[1]) * Math.min(1, dt * 10);
    // yaw
    const ey = wrap(this.target.yaw - this.yaw);
    const yr = clamp(ey * 3, -YAW_RATE, YAW_RATE);
    this.yaw += yr * dt;

    const speed = Math.hypot(this.v[0], this.v[1], this.v[2]);
    const settled = Math.hypot(e[0], e[1], e[2]) < 0.012 && speed < 0.03 && Math.abs(ey) < 0.01;

    if (landing && this.p[2] <= 0.005) {
      this.p[2] = 0;
      this.v = [0, 0, 0];
      this.tilt = [0, 0];
      this.state = "landed";
      const h = this.world.home || [0, 0];
      const pad = this.padAt(this.p[0], this.p[1]);
      this.events.landings.push({ x: this.p[0] - h[0], y: this.p[1] - h[1], pad: pad ? pad.id : null, byCode: this.events.byCode });
      this.finish();
      return;
    }
    if (this.job && (this.job.kind === "move" || this.job.kind === "turn" || this.job.kind === "takeoff") && settled && this.state === "flying") {
      this.yaw = wrap(this.target.yaw);
      this.target.yaw = this.yaw;
      this.finish();
    }
  }

  autoLand() {
    this.warning = "warn_battery_land";
    if (this.job) {
      const j = this.job;
      this.job = null;
      j.reject(new DroneError("err_battery_low"));
    }
    this.state = "landing";
    this.target = { p: [this.p[0], this.p[1], 0], yaw: this.yaw };
    this.job = { kind: "land", resolve: () => {}, reject: () => {} };
  }

  stepItems(dt) {
    const rest = ITEM / 2;
    for (const pc of this.items) {
      if (pc.held) {
        pc.p = [this.p[0], this.p[1], this.p[2] - HANG];
        continue;
      }
      if (pc.p[2] > rest) {
        pc.v[2] -= G * dt;
        for (let k = 0; k < 2; k++) pc.v[k] *= 1 - dt * 0.8;
        for (let k = 0; k < 3; k++) pc.p[k] += pc.v[k] * dt;
        if (pc.p[2] <= rest) {
          pc.p[2] = rest;
          pc.broke = pc.broke || pc.dropZ > BREAK_Z;
          const pad = this.padAt(pc.p[0], pc.p[1]);
          pc.onPad = pad ? pad.id : null;
          pc.v = [0, 0, 0];
        }
      }
    }
  }

  crashInto(what) {
    if (this.state === "crashed") return;
    this.state = "crashed";
    this.crash = what;
    this.events.crashed = true;
    this.v = [this.v[0] * -0.3, this.v[1] * -0.3, Math.min(0, this.v[2])];
    this.tilt = [0.6, 0.4];
    const held = this.held;
    if (held) { held.held = false; held.v = [0, 0, 0]; held.dropZ = this.p[2]; }
    if (this.job) {
      const j = this.job;
      this.job = null;
      j.reject(new DroneError("err_crash", { what }));
    }
  }

  checkWorld(prev) {
    if (!this.flying || this.p[2] < 0.03) return;
    const p = this.p;
    const r = this.world.room;
    const R = DRONE_R * 0.8;
    if (p[0] - R < r.x[0] || p[0] + R > r.x[1] || p[1] - R < r.y[0] || p[1] + R > r.y[1]) return this.crashInto("wall");
    if (p[2] + 0.06 > r.z) return this.crashInto("ceiling");
    for (const b of this.solidBoxes()) {
      if (sphereBox(p, R, b)) return this.crashInto(b.what || "obstacle");
    }
    const h0 = this.world.home || [0, 0];
    // hoops: the ring itself is solid; flying through the middle counts
    (this.world.hoops || []).forEach((h, i) => {
      const ax = h.axis; // 0: the ring faces along x, 1: along y
      const o = 1 - ax;
      const a = prev[ax] - h.p[ax], b = p[ax] - h.p[ax];
      const rad = Math.hypot(p[o] - h.p[o], p[2] - h.p[2]);
      // the drone's disc touches the ring tube
      if (Math.abs(b) < 0.06 && rad > h.r - DRONE_R * 0.55 && rad < h.r + DRONE_R * 0.55 + 0.03) {
        this.crashInto("hoop");
        return;
      }
      if (a * b <= 0 && a !== b && rad < h.r - 0.04 && !this.events.hoops.includes(i)) this.events.hoops.push(i);
    });
    // floor markers count when the drone passes over them
    (this.world.markers || []).forEach((m, i) => {
      if (Math.hypot(p[0] - h0[0] - m[0], p[1] - h0[1] - m[1]) < 0.15 && !this.events.markers.includes(i)) this.events.markers.push(i);
    });
  }
}

// ---------------- geometry helpers
function sphereBox(p, r, b) {
  let d2 = 0;
  for (let k = 0; k < 3; k++) {
    const v = p[k] < b.min[k] ? b.min[k] - p[k] : p[k] > b.max[k] ? p[k] - b.max[k] : 0;
    d2 += v * v;
  }
  return d2 < r * r;
}

function rayBox(o, d, b) {
  // horizontal ray at the drone's height
  if (o[2] < b.min[2] || o[2] > b.max[2]) return null;
  let t0 = 0, t1 = Infinity;
  for (let k = 0; k < 2; k++) {
    if (Math.abs(d[k]) < 1e-9) {
      if (o[k] < b.min[k] || o[k] > b.max[k]) return null;
    } else {
      let a = (b.min[k] - o[k]) / d[k], c = (b.max[k] - o[k]) / d[k];
      if (a > c) [a, c] = [c, a];
      t0 = Math.max(t0, a);
      t1 = Math.min(t1, c);
      if (t0 > t1) return null;
    }
  }
  return t0;
}

/** The two posts that hold a hoop up, as boxes. */
export function hoopPosts(h) {
  const out = [];
  const w = 0.03;
  for (const side of [-1, 1]) {
    const c = [h.p[0], h.p[1]];
    // posts stand beside the ring, in the ring's plane
    c[1 - h.axis] += side * (h.r + 0.05);
    out.push({ min: [c[0] - w, c[1] - w, 0], max: [c[0] + w, c[1] + w, h.p[2] + 0.02], what: "hoop" });
  }
  return out;
}
