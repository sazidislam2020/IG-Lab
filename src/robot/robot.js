// The robot controller: what runs inside the cabinet of a real arm.
// - motion queue (MoveJ / MoveL / jog) producing a reference q_ref(t)
// - one servo loop per joint at 1 kHz (PID for the industrial arm, the RC
//   servo's own proportional loop for the hobby arm)
// - motor model: torque limit falling with speed, joint inertia, friction,
//   gravity load including the payload in the gripper
// - safety: soft limits, mechanical stops, following-error and collision
//   faults, emergency stop, speed override
import { forward, gravityTorque, leverArms, ikFrom, rotateWorld, rotateLocal, col, withinLimits } from "./kinematics.js";
import { planJoint, planLinear } from "./trajectory.js";
import { RAD } from "./specs.js";

export const CONTROL_DT = 0.001;
const INTERP_DT = 0.008;
const LOG_EVERY = 10; // log at 100 Hz
const LOG_LEN = 600; // 6 s of history

export class Robot {
  constructor(spec) {
    this.spec = spec;
    this.n = spec.dh.length;
    const home = spec.homeDeg.map((d) => d * RAD);
    this.q = home.slice();
    this.qd = new Array(this.n).fill(0);
    this.qRef = home.slice();
    this.qdRef = new Array(this.n).fill(0);
    this.integ = new Array(this.n).fill(0);
    this.tau = new Array(this.n).fill(0);
    this.gains = {
      kp: (spec.controller.kp || []).slice(),
      ki: (spec.controller.ki || new Array(this.n).fill(0)).slice(),
      kd: (spec.controller.kd || []).slice(),
    };
    this.speed = 0.5; // override 0.01..1
    this.payload = 0; // kg actually held (from the gripper)
    this.payloadSetting = 0; // kg the controller is told (PAYLOAD command)
    // The declared load counts only while the gripper holds something, like a
    // grip-load signal on a real controller. Set by the world each step.
    this.gripLoaded = false;
    this.queue = [];
    this.motion = null;
    this.jogVel = null; // { mode, axis, dir }
    this.estop = false;
    this.fault = null; // { code, message }
    this.warning = null;
    this.time = 0;
    this.interpClock = 0;
    this.stallTime = new Array(this.n).fill(0);
    this.log = [];
    this.logTick = 0;
    this.trace = []; // tool positions for drawing the path
    this.fk = forward(spec, this.q);
    this.listeners = new Set();
    this.completed = {}; // finished moves by label, for lesson checks
  }

  // ---------- commands ----------
  canMove() {
    if (this.estop) return "Emergency stop is pressed. Release it first.";
    if (this.fault) return `Fault: ${this.fault.message} Reset the fault first.`;
    return null;
  }

  moveJ(q1, opts = {}) {
    const why = this.canMove();
    if (why) return { error: why };
    const from = this.queueEnd();
    const plan = planJoint(this.spec, from, q1, opts.speed ?? this.speed);
    if (plan.error) return plan;
    this.queue.push({ plan, label: opts.label || "MoveJ" });
    return { ok: true, T: plan.T };
  }

  moveL(pose, opts = {}) {
    const why = this.canMove();
    if (why) return { error: why };
    const from = this.queueEnd();
    const plan = planLinear(this.spec, from, pose, opts.speed ?? this.speed);
    if (plan.error) return plan;
    this.queue.push({ plan, label: opts.label || "MoveL" });
    return { ok: true, T: plan.T };
  }

  /** Joint angles where the last queued move ends. */
  queueEnd() {
    if (this.queue.length) {
      const last = this.queue[this.queue.length - 1].plan;
      return last.at(last.T).q;
    }
    if (this.motion) return this.motion.plan.at(this.motion.plan.T).q;
    return this.qRef.slice();
  }

  /** Start/stop continuous jogging. mode: joint | world | tool. */
  jog(mode, axis, dir) {
    if (dir === 0) { this.jogVel = null; this.qdRef.fill(0); return null; }
    const why = this.canMove();
    if (why) return why;
    this.stop(false);
    this.jogVel = { mode, axis, dir };
    return null;
  }

  /** Controlled stop: drop the queue, brake along the path. */
  stop(clearFault = false) {
    this.queue = [];
    if (this.motion) {
      this.motion = null;
    }
    this.target = null;
    this.qRef = this.q.slice();
    this.qdRef.fill(0);
    this.integ.fill(0);
    if (clearFault) this.fault = null;
  }

  setEstop(on) {
    this.estop = on;
    if (on) {
      this.target = null;
      this.queue = [];
      this.motion = null;
      this.jogVel = null;
      this.qd.fill(0);
      this.qRef = this.q.slice();
      this.qdRef.fill(0);
      this.integ.fill(0);
    }
    this.emit();
  }

  resetFault() {
    this.target = null;
    this.fault = null;
    this.warning = null;
    this.qRef = this.q.slice();
    this.qdRef.fill(0);
    this.integ.fill(0);
    this.stallTime.fill(0);
    this.emit();
  }

  raise(code, message) {
    if (this.fault) return;
    this.fault = { code, message };
    this.target = null;
    this.queue = [];
    this.motion = null;
    this.jogVel = null;
    // Brakes engage: the arm holds where it is.
    this.qd.fill(0);
    this.qRef = this.q.slice();
    this.qdRef.fill(0);
    this.integ.fill(0);
    this.emit();
  }

  /** Teleport (used when switching arms or resetting the scene). */
  setPose(q) {
    this.target = null;
    this.q = q.slice();
    this.qRef = q.slice();
    this.qd.fill(0);
    this.qdRef.fill(0);
    this.integ.fill(0);
    this.queue = [];
    this.motion = null;
    this.fk = forward(this.spec, this.q);
    this.trace = [];
  }

  get busy() {
    return !!(this.motion || this.queue.length || this.jogVel);
  }

  /** Motion finished and the arm has settled on the target. */
  get settled() {
    if (this.busy) return false;
    // An RC servo droops a few degrees under load and stays there, so for
    // it "settled" means "stopped moving".
    if (this.spec.kind === "servo") return this.qd.every((v) => Math.abs(v) < 0.03);
    return this.q.every((v, i) => Math.abs(v - this.qRef[i]) < 0.3 * RAD) && this.qd.every((v) => Math.abs(v) < 0.05);
  }

  // ---------- 125 Hz interpolator: decides where the joints should be ----------
  interpolate() {
    if (this.estop || this.fault) return;
    // Land exactly on the last sample, then aim at the next one.
    if (this.target) { this.qRef = this.target.slice(); this.target = null; }
    if (this.jogVel) return this.interpolateJog();
    if (!this.motion && this.queue.length) {
      const next = this.queue.shift();
      this.motion = { ...next, t: 0 };
    }
    if (!this.motion) {
      this.qdRef.fill(0);
      this.qddRef = null;
      return;
    }
    const m = this.motion;
    m.t += INTERP_DT;
    const { q } = m.plan.at(m.t);
    this.target = q;
    const prev = this.qdRef;
    this.qdRef = q.map((v, i) => (v - this.qRef[i]) / INTERP_DT);
    this.qddRef = this.qdRef.map((v, i) => (v - prev[i]) / INTERP_DT);
    if (m.t >= m.plan.T) {
      this.motion = null;
      this.completed[m.label] = (this.completed[m.label] || 0) + 1;
    }
  }

  interpolateJog() {
    const { mode, axis, dir } = this.jogVel;
    const spec = this.spec;
    if (mode === "joint") {
      const j = spec.joints[axis];
      const v = j.vmax * 0.25 * this.speed * dir;
      const next = this.qRef.slice();
      next[axis] = Math.min(j.max, Math.max(j.min, next[axis] + v * INTERP_DT));
      if (next[axis] === j.max || next[axis] === j.min) this.warning = `${j.name} is at its soft limit`;
      this.target = next;
      this.qdRef = next.map((x, i) => (x - this.qRef[i]) / INTERP_DT);
      return;
    }
    // Cartesian jog: axis 0-2 = X/Y/Z, 3-5 = rotate about X/Y/Z.
    const fk = forward(spec, this.qRef);
    const pose = { p: fk.tool.p.slice(), R: fk.tool.R.slice() };
    const lin = spec.linear.vmax * 0.15 * this.speed * dir * INTERP_DT;
    const rot = spec.linear.wmax * 0.25 * this.speed * dir * INTERP_DT;
    const unit = [[1, 0, 0], [0, 1, 0], [0, 0, 1]][axis % 3];
    if (axis < 3) {
      const d = mode === "tool" ? col(fk.tool.R, axis) : unit;
      pose.p = pose.p.map((v, k) => v + d[k] * lin);
    } else if (mode === "tool") {
      pose.R = rotateLocal(pose.R, unit, rot);
    } else {
      pose.R = rotateWorld(pose.R, unit, rot);
    }
    // Tight tolerance: one jog tick is well under a millimetre.
    const sol = ikFrom(spec, pose, this.qRef, { maxIter: 30, posTol: 1e-5, rotTol: 1e-4 });
    if (!sol.ok || !withinLimits(spec, sol.q)) {
      this.warning = "Can't go further that way (reach, joint limit or singularity)";
      this.qdRef.fill(0);
      return;
    }
    for (let i = 0; i < this.n; i++) {
      if (Math.abs(sol.q[i] - this.qRef[i]) / INTERP_DT > spec.joints[i].vmax) {
        this.warning = `Singularity: ${spec.joints[i].name} would spin too fast. Jog the joints instead.`;
        this.qdRef.fill(0);
        return;
      }
    }
    this.warning = null;
    this.target = sol.q;
    this.qdRef = sol.q.map((x, i) => (x - this.qRef[i]) / INTERP_DT);
  }

  // ---------- 1 kHz servo loop and motor/arm physics ----------
  step(dt = CONTROL_DT) {
    const spec = this.spec;
    this.time += dt;
    this.interpClock += dt;
    if (this.interpClock >= INTERP_DT - 1e-9) {
      this.interpClock -= INTERP_DT;
      this.interpolate();
    }
    // Reference moves linearly toward the interpolator's latest target.
    if (!this.estop && !this.fault) {
      for (let i = 0; i < this.n; i++) this.qRef[i] += this.qdRef[i] * dt;
    }

    const fk = (this.fk = forward(spec, this.q));
    const tauG = gravityTorque(spec, fk, this.payload);
    if (this.estop || this.fault) {
      // Brakes hold the joints.
      this.tau.fill(0);
      this.qd.fill(0);
      this.record(tauG);
      return;
    }
    const lever = leverArms(spec, fk);
    const ctl = spec.controller;
    const load = this.gripLoaded ? this.payloadSetting : 0;
    const tauFF = ctl.gravityFeedForward ? gravityTorque(spec, fk, load) : null;
    for (let i = 0; i < this.n; i++) {
      const e = this.qRef[i] - this.q[i];
      let cmd;
      if (ctl.type === "pid") {
        // Anti-windup: integrate only close to the target, so a big step
        // doesn't charge the I term and leave a slow creeping overshoot.
        if (Math.abs(e) < 3 * RAD) this.integ[i] += e * dt;
        const iMax = spec.torqueMax[i] / Math.max(1e-6, this.gains.ki[i]);
        this.integ[i] = Math.max(-iMax, Math.min(iMax, this.integ[i]));
        cmd = this.gains.kp[i] * e + this.gains.ki[i] * this.integ[i] + this.gains.kd[i] * (this.qdRef[i] - this.qd[i]);
        if (tauFF) cmd -= tauFF[i];
        // Acceleration feed-forward: torque the planned acceleration needs.
        if (this.qddRef) cmd += (spec.inertia[i] + load * lever[i] * lever[i]) * this.qddRef[i];
      } else {
        // RC servo: proportional to the error, nothing inside the dead band.
        const eb = Math.abs(e) <= ctl.deadband ? 0 : e - Math.sign(e) * ctl.deadband;
        cmd = this.gains.kp[i] * eb - this.gains.kd[i] * this.qd[i];
      }
      // Motor: max torque shrinks as speed rises (torque-speed line).
      const tMax = spec.torqueMax[i];
      const w0 = spec.noLoadSpeed[i];
      const sameDir = Math.sign(cmd) === Math.sign(this.qd[i]);
      const avail = sameDir ? tMax * Math.max(0, 1 - Math.abs(this.qd[i]) / w0) : tMax;
      const tau = Math.max(-avail, Math.min(avail, cmd));
      this.tau[i] = tau;
      const inertia = spec.inertia[i] + (this.payload + (spec.gripper.mass || 0)) * lever[i] * lever[i];
      const qdd = (tau + tauG[i] - spec.friction[i] * this.qd[i]) / inertia;
      this.qd[i] += qdd * dt;
      this.q[i] += this.qd[i] * dt;
      // Mechanical end stops, a little past the soft limits.
      const j = spec.joints[i];
      const lo = j.min - 3 * RAD, hi = j.max + 3 * RAD;
      if (this.q[i] < lo || this.q[i] > hi) {
        this.q[i] = Math.max(lo, Math.min(hi, this.q[i]));
        this.qd[i] = 0;
      }
      // Saturated motor for a while = overload.
      this.stallTime[i] = Math.abs(tau) >= avail * 0.98 && Math.abs(e) > 2 * RAD ? this.stallTime[i] + dt : 0;
      // (Switched off during a tuning step test, as on real drives.)
      if (ctl.type === "pid" && !this.stepTesting && Math.abs(e) > 8 * RAD) {
        this.raise(
          "following",
          `${j.name} fell ${Math.round(Math.abs(e) / RAD)} deg behind its target. The motor can't deliver the torque: payload too heavy or moving too fast.`
        );
        return;
      }
      if (ctl.type === "servo" && this.stallTime[i] > 0.6) {
        this.warning = `${j.name} servo is stalled: it needs more than its ${tMax} N*m. Lighter payload or keep the load closer.`;
      }
    }
    this.record(tauG);
  }

  record(tauG) {
    if (++this.logTick < LOG_EVERY) return;
    this.logTick = 0;
    this.log.push({ t: this.time, q: this.q.slice(), qRef: this.qRef.slice(), qd: this.qd.slice(), tau: this.tau.slice(), tauG: tauG.slice() });
    if (this.log.length > LOG_LEN) this.log.shift();
    const p = this.fk.tool.p;
    const last = this.trace[this.trace.length - 1];
    if (!last || Math.hypot(p[0] - last[0], p[1] - last[1], p[2] - last[2]) > 0.003) {
      this.trace.push(p.slice());
      if (this.trace.length > 1500) this.trace.shift();
    }
  }

  // Observers are told when state the UI shows changes in a discrete way.
  on(fn) { this.listeners.add(fn); return () => this.listeners.delete(fn); }
  emit() { this.listeners.forEach((fn) => fn(this)); }

  /** Encoder reading (what a real controller actually sees). */
  encoder(i) {
    if (this.spec.encoderCounts) {
      const c = this.spec.encoderCounts;
      return Math.round((this.q[i] / (2 * Math.PI)) * c) * ((2 * Math.PI) / c);
    }
    return this.q[i]; // hobby servos report nothing; shown as "commanded"
  }

  /** RC servo pulse width for a joint angle (hobby arm). */
  pwmUs(i, q = this.qRef[i]) {
    const { minUs, maxUs } = this.spec.pwm || { minUs: 500, maxUs: 2500 };
    const centre = this.spec.joints[i].servoCentre || 0;
    const servoDeg = Math.max(0, Math.min(180, (q - centre) / RAD + 90));
    return Math.round(minUs + ((maxUs - minUs) * servoDeg) / 180);
  }
}
