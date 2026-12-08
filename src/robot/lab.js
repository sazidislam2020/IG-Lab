// The lab: owns the robot controller, physics world and 3D view, and runs
// them on fixed time steps (1 kHz servo, 250 Hz physics) whatever the
// screen's refresh rate. React only reads snapshots (~10 per second).
import * as THREE from "three";
import { Robot, CONTROL_DT } from "./robot.js";
import { World, PHYS_DT } from "./world.js";
import { LabView, ArmView, r2w } from "./view.js";
import { forward, ik, ikAll, manipulability, mul, rToRpy } from "./kinematics.js";
import { parse, execute, ProgramError } from "./program.js";
import * as IND from "./program_industrial.js";
import { armById, RAD, DEG } from "./specs.js";

const STEPS_PER_PHYS = Math.round(PHYS_DT / CONTROL_DT);

export class Lab {
  constructor(container, RAPIER, armId, onChange) {
    this.R = RAPIER;
    this.view = new LabView(container);
    this.onChange = onChange;
    this.points = {}; // taught points P1, P2...
    this.console = [];
    this.program = null; // { gen, waiting, line }
    this.toggles = { frames: false, trace: true, workspace: false, ghosts: true };
    this.events = { movejSpeeds: new Set(), solutionUsed: false, stepTests: [] };
    this.solutions = [];
    this.stepTest = null;
    this.setArm(armId);
    this.acc = 0;
    this.last = performance.now();
    this.uiClock = 0;
    this.raf = requestAnimationFrame(this.frame);
  }

  setArm(id) {
    const spec = armById(id);
    this.stopProgram();
    this.stepTest = null;
    if (this.world) this.world.dispose();
    if (this.arm) { this.view.robotLayer.remove(this.arm.group); this.arm.dispose(); }
    this.clearGhosts();
    this.view.objectLayer.clear();
    this.view.overlay.clear();
    this.spec = spec;
    this.robot = new Robot(spec);
    this.view.buildBench(spec);
    this.arm = new ArmView(spec);
    this.arm.showFrames(this.toggles.frames);
    this.view.robotLayer.add(this.arm.group);
    this.world = new World(this.R, this.view, spec);
    this.points = {};
    this.console = [];
    this.trace = null;
    this.workspace = null;
    this.buildTrace();
    if (this.toggles.workspace) this.buildWorkspace();
    this.wobjLayer = new THREE.Group();
    this.view.overlay.add(this.wobjLayer);
    this.wobjFrames = [];
    this.maxManip = manipulability(spec, spec.readyDeg.map((d) => d * RAD)) || 1;
    this.notify(true);
  }

  // ---------- main loop ----------
  frame = (now) => {
    this.raf = requestAnimationFrame(this.frame);
    const dt = Math.min(0.1, (now - this.last) / 1000);
    this.last = now;
    this.acc += dt;
    let n = 0;
    while (this.acc >= PHYS_DT && n < 40) {
      for (let k = 0; k < STEPS_PER_PHYS; k++) this.robot.step(CONTROL_DT);
      const hit = this.world.step(this.robot, PHYS_DT);
      if (hit && !this.robot.fault) this.robot.raise("collision", hit);
      this.runProgram(PHYS_DT);
      this.runStepTest();
      this.acc -= PHYS_DT;
      n++;
    }
    if (n === 40) this.acc = 0; // tab was asleep: don't fast-forward
    this.world.syncMeshes();
    const fk = this.arm.update(this.robot.q, this.world.grip.width);
    this.updateTrace(fk);
    this.view.render();
    this.uiClock += dt;
    if (this.uiClock > 0.1) { this.uiClock = 0; this.notify(); }
  };

  notify(force = false) {
    if (this.onChange) this.onChange(this.snapshot(), force);
  }

  snapshot() {
    const r = this.robot, spec = this.spec;
    const fk = r.fk || forward(spec, r.q);
    const rpy = rToRpy(fk.tool.R);
    const manip = manipulability(spec, r.q) / this.maxManip;
    return {
      armId: spec.id,
      q: r.q.map((v) => v * DEG),
      qRef: r.qRef.map((v) => v * DEG),
      qd: r.qd.map((v) => v * DEG),
      tau: r.tau.slice(),
      encoder: r.q.map((_, i) => r.encoder(i) * DEG),
      pwm: spec.kind === "servo" ? r.q.map((_, i) => r.pwmUs(i)) : null,
      tool: { x: fk.tool.p[0] * 1000, y: fk.tool.p[1] * 1000, z: fk.tool.p[2] * 1000, rx: rpy.roll * DEG, ry: rpy.pitch * DEG, rz: rpy.yaw * DEG },
      manip,
      speed: r.speed,
      busy: r.busy,
      estop: r.estop,
      fault: r.fault,
      warning: r.warning,
      grip: { width: this.world.grip.width * 1000, force: this.world.grip.force, held: this.world.grip.held?.label || null, note: this.world.grip.note },
      payload: r.payload,
      payloadSetting: r.payloadSetting,
      program: this.program ? { line: this.program.line, running: true, paused: !!this.program.paused } : null,
      console: this.console.slice(-60),
      points: Object.keys(this.points),
      io: this.ioSnapshot(),
      solutions: this.solutions.map((s) => s.q.map((v) => v * DEG)),
      toggles: { ...this.toggles },
      gains: { kp: r.gains.kp.slice(), ki: r.gains.ki.slice(), kd: r.gains.kd.slice() },
      stepResult: this.events.stepTests[this.events.stepTests.length - 1] || null,
      stepRunning: !!this.stepTest,
      time: r.time,
    };
  }

  // ---------- drawing helpers ----------
  buildTrace() {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(1500 * 3), 3));
    geo.setDrawRange(0, 0);
    this.trace = new THREE.Line(geo, new THREE.LineBasicMaterial({ color: "#ffb020" }));
    this.trace.frustumCulled = false;
    this.view.overlay.add(this.trace);
  }

  updateTrace() {
    if (!this.trace) return;
    this.trace.visible = this.toggles.trace;
    if (!this.toggles.trace) return;
    const pts = this.robot.trace;
    const arr = this.trace.geometry.attributes.position.array;
    for (let i = 0; i < pts.length; i++) {
      const w = r2w(pts[i]);
      arr[i * 3] = w.x; arr[i * 3 + 1] = w.y; arr[i * 3 + 2] = w.z;
    }
    this.trace.geometry.attributes.position.needsUpdate = true;
    this.trace.geometry.setDrawRange(0, pts.length);
  }

  /** Point cloud of where the tool can go (random joint samples). */
  buildWorkspace() {
    if (this.workspace) { this.view.overlay.remove(this.workspace); this.workspace.geometry.dispose(); }
    const spec = this.spec;
    const N = 6000;
    const pos = new Float32Array(N * 3), colr = new Float32Array(N * 3);
    let k = 0;
    const c = new THREE.Color();
    for (let i = 0; i < N; i++) {
      const q = spec.joints.map((j) => j.min + (j.max - j.min) * Math.random());
      const p = forward(spec, q).tool.p;
      if (p[2] < 0) continue;
      const w = r2w(p);
      pos[k * 3] = w.x; pos[k * 3 + 1] = w.y; pos[k * 3 + 2] = w.z;
      c.setHSL(0.55 - Math.min(1, p[2] / (spec.reach * 1.2)) * 0.5, 0.8, 0.6);
      colr[k * 3] = c.r; colr[k * 3 + 1] = c.g; colr[k * 3 + 2] = c.b;
      k++;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(pos.slice(0, k * 3), 3));
    geo.setAttribute("color", new THREE.BufferAttribute(colr.slice(0, k * 3), 3));
    this.workspace = new THREE.Points(geo, new THREE.PointsMaterial({ size: spec.reach * 0.008, vertexColors: true, transparent: true, opacity: 0.55, depthWrite: false }));
    this.view.overlay.add(this.workspace);
  }

  setToggle(name, on) {
    this.toggles[name] = on;
    if (name === "frames") this.arm.showFrames(on);
    if (name === "workspace") {
      if (on) this.buildWorkspace();
      else if (this.workspace) { this.view.overlay.remove(this.workspace); this.workspace.geometry.dispose(); this.workspace = null; }
    }
    if (name === "ghosts") this.ghosts?.forEach((g) => (g.group.visible = on));
    if (name === "trace" && !on) this.robot.trace = [];
    this.notify(true);
  }

  clearGhosts() {
    (this.ghosts || []).forEach((g) => { this.view.robotLayer.remove(g.group); g.dispose(); });
    this.ghosts = [];
    this.solutions = [];
  }

  /** All IK solutions for the tool's current pose, drawn as ghost arms. */
  showSolutions() {
    this.clearGhosts();
    const fk = forward(this.spec, this.robot.q);
    const sols = ikAll(this.spec, fk.tool, this.robot.q, { seeds: 60 });
    this.solutions = sols;
    const colors = ["#22d3ee", "#a78bfa", "#4ade80", "#facc15", "#f472b6", "#60a5fa", "#fb923c", "#2dd4bf"];
    this.ghosts = sols.slice(1, 9).map((s, i) => {
      const g = new ArmView(this.spec, { ghost: true, color: colors[i % colors.length] });
      g.update(s.q, this.world.grip.width);
      g.group.visible = this.toggles.ghosts;
      this.view.robotLayer.add(g.group);
      return g;
    });
    this.notify(true);
    return sols.length;
  }

  useSolution(i) {
    const s = this.solutions[i];
    if (!s) return;
    const r = this.robot.moveJ(s.q, { label: "IK solution" });
    if (r.error) return this.log(r.error, "error");
    if (i > 0) this.events.solutionUsed = true;
    this.clearGhosts();
    this.notify(true);
  }

  // ---------- commands from the UI ----------
  // key/vars: an i18n key (robot.<key>) the console shows instead of text, in the student's language
  log(text, kind = "info", key = null, vars = null) {
    this.console.push({ t: this.robot.time, text, kind, key, vars });
    if (this.console.length > 200) this.console.shift();
    this.notify(true);
  }

  jog(mode, axis, dir) {
    const why = this.robot.jog(mode, axis, dir);
    if (why) this.log(why, "error");
  }

  moveJDeg(deg, label) {
    const r = this.robot.moveJ(deg.map((d) => d * RAD), { label });
    if (r.error) this.log(r.error, "error");
    else this.events.movejSpeeds.add(Math.round(this.robot.speed * 100));
    return r;
  }

  setSpeed(pct) { this.robot.speed = Math.max(0.01, Math.min(1, pct / 100)); this.notify(true); }
  setGripper(open) { this.world.setGripper(open); this.notify(true); }
  setEstop(on) {
    this.robot.setEstop(on);
    if (on) { this.stopProgram("Emergency stop pressed"); this.world.grip.cmd = this.world.grip.width; }
    this.notify(true);
  }
  resetFault() { this.robot.resetFault(); this.notify(true); }
  setPayloadSetting(kg) { this.robot.payloadSetting = Math.max(0, kg); this.notify(true); }
  setGain(kind, i, v) { this.robot.gains[kind][i] = v; this.notify(true); }
  resetGains() {
    const c = this.spec.controller;
    this.robot.gains = { kp: c.kp.slice(), ki: (c.ki || this.robot.gains.ki.map(() => 0)).slice(), kd: c.kd.slice() };
    this.notify(true);
  }

  resetScene() {
    this.stopProgram();
    this.robot.setEstop(false);
    this.robot.resetFault();
    this.robot.setPose(this.spec.homeDeg.map((d) => d * RAD));
    this.world.grip.held = null;
    this.world.grip.width = this.world.grip.cmd = this.spec.gripper.maxOpen;
    this.world.grip.note = "";
    this.robot.payloadSetting = 0;
    this.world.resetParts();
    this.clearGhosts();
    this.notify(true);
  }

  teachPoint() {
    const fk = forward(this.spec, this.robot.q);
    const name = `P${Object.keys(this.points).length + 1}`;
    this.points[name] = { p: fk.tool.p.slice(), R: fk.tool.R.slice() };
    this.log(`${name} taught at X ${Math.round(fk.tool.p[0] * 1000)}  Y ${Math.round(fk.tool.p[1] * 1000)}  Z ${Math.round(fk.tool.p[2] * 1000)} mm`);
    return name;
  }

  // ---------- programs ----------
  startProgram(src, { step = false, lang = "kids" } = {}) {
    if (lang === "industrial") return this.startIndustrial(src, step);
    this.stopProgram();
    let prog;
    try {
      prog = parse(src);
    } catch (e) {
      this.log(e instanceof ProgramError ? `Line ${e.line}: ${e.message}` : e.message, "error");
      return false;
    }
    const why = this.robot.canMove();
    if (why) { this.log(why, "error"); return false; }
    const ctx = {
      robot: this.robot,
      world: this.world,
      spec: this.spec,
      points: this.points,
      print: (t) => this.log(t),
      setLine: (l) => { if (this.program) this.program.line = l; },
    };
    this.program = { gen: execute(prog, ctx), waiting: null, line: 0, paused: step, stepOnce: false };
    this.log(step ? "Program loaded. Press Step to run one line at a time." : "Program started");
    this.advance();
    return true;
  }

  /** Industrial mode (RAPID): same robot and program loop, another language. */
  startIndustrial(src, step) {
    this.stopProgram();
    let prog;
    try {
      prog = IND.parse(src);
    } catch (e) {
      this.logError(e);
      return false;
    }
    const why = this.robot.canMove();
    if (why) { this.log(why, "error", "e_robot_plain", { msg: why }); return false; }
    const ctx = {
      robot: this.robot,
      world: this.world,
      spec: this.spec,
      io: { get: (n) => this.ioGet(n), set: (n, v) => this.ioSet(n, v) },
      print: (t) => this.log(t),
      note: (key, vars) => this.log(key, "info", key, vars),
      pause: () => { if (this.program) this.program.paused = true; this.log("Stop", "info", "msg_stop_instr"); },
      setLine: (l) => { if (this.program) this.program.line = l; },
    };
    this.program = { gen: IND.execute(prog, ctx), waiting: null, line: 0, paused: step, stepOnce: false, lang: "industrial" };
    if (step) this.log("Program loaded", "info", "msg_loaded_step");
    else this.log("Program started", "info", "msg_started");
    this.advance();
    return true;
  }

  logError(e) {
    if (e instanceof IND.ProgramError) this.log(`Line ${e.line}: ${e.message}`, "error", e.key, { ...e.vars, line: e.line });
    else if (e instanceof ProgramError) this.log(`Line ${e.line}: ${e.message}`, "error");
    else this.log(String(e.message || e), "error");
  }

  // ---------- I/O (Industrial mode) ----------
  ioGet(name) {
    const g = this.world.grip;
    if (name === "doGrip") return g.cmd < this.spec.gripper.maxOpen / 2 ? 1 : 0;
    if (name === "diGripped") return g.held ? 1 : 0;
    if (name === "diTray") return this.partsInTray() > 0 ? 1 : 0;
    return 0;
  }

  ioSet(name, v) {
    if (name === "doGrip") this.world.setGripper(v === 0);
    this.notify(true);
  }

  ioSnapshot() {
    return Object.fromEntries([...IND.OUTPUTS, ...IND.INPUTS].map((n) => [n, this.ioGet(n)]));
  }

  partsInTray() {
    const t = this.world.fixtures.tray;
    let n = 0;
    for (const p of this.world.parts) {
      if (p === this.world.grip.held) continue;
      const c = this.world.partPos(p.id);
      if (c && Math.abs(c[0] - t.pos[0]) < t.size[0] / 2 && Math.abs(c[1] - t.pos[1]) < t.size[1] / 2) n++;
    }
    return n;
  }

  // ---------- work objects and taught points (Industrial mode) ----------
  /** Draw the axes of each work object: [{ name, frame: { R, p } }]. */
  showWobjs(list) {
    this.wobjLayer.clear();
    const len = this.spec.kind === "servo" ? 0.04 : 0.1;
    for (const { frame } of list || []) {
      const o = r2w(frame.p);
      [[1, 0, 0, "#ef4444"], [0, 1, 0, "#22c55e"], [0, 0, 1, "#3b82f6"]].forEach(([x, y, z, color]) => {
        const R = frame.R;
        const d = [R[0] * x + R[1] * y + R[2] * z, R[3] * x + R[4] * y + R[5] * z, R[6] * x + R[7] * y + R[8] * z];
        const tip = r2w(frame.p.map((v, i) => v + d[i] * len));
        const geo = new THREE.BufferGeometry().setFromPoints([o, tip]);
        this.wobjLayer.add(new THREE.Line(geo, new THREE.LineBasicMaterial({ color, depthTest: false })));
      });
    }
  }

  /** The tool's pose now, in a work object's frame (metres). */
  poseIn(frame) {
    const t = forward(this.spec, this.robot.q).tool;
    return mul(IND.invFrame(frame), { R: t.R, p: t.p });
  }

  /** Joint move to a point given in a work object (the Points list's Go to). */
  goTo(frame, pose, name) {
    const sol = ik(this.spec, mul(frame, pose), this.robot.queueEnd());
    if (!sol) return this.log("Out of reach", "error", "e_goto_reach", { name });
    const r = this.robot.moveJ(sol.q, { label: "Go to" });
    if (r.error) this.log(r.error, "error", "e_robot_plain", { msg: r.error });
  }

  advance() {
    const pr = this.program;
    if (!pr) return;
    try {
      const r = pr.gen.next();
      if (r.done) {
        this.log("Program finished", "ok", "msg_finished");
        this.program = null;
      } else {
        pr.waiting = r.value.wait != null ? { until: null, left: r.value.wait } : { until: r.value.until };
        const moving = this.robot.motion || this.robot.queue[0];
        if (moving && /MOVEJ|HOME|READY/.test(moving.label)) this.events.movejSpeeds.add(Math.round(this.robot.speed * 100));
      }
    } catch (e) {
      this.logError(e);
      this.program = null;
      this.robot.stop(false);
    }
    this.notify(true);
  }

  runProgram(dt) {
    const pr = this.program;
    if (!pr || !pr.waiting) return;
    if (pr.waiting.left != null) {
      pr.waiting.left -= dt;
      if (pr.waiting.left > 0) return;
    } else if (!pr.waiting.until()) return;
    pr.waiting = null;
    if (pr.paused && !pr.stepOnce) return;
    pr.stepOnce = false;
    this.advance();
  }

  stepProgram() {
    const pr = this.program;
    if (!pr) return;
    if (!pr.waiting) { pr.stepOnce = false; this.advance(); }
    else pr.stepOnce = true;
  }

  pauseProgram(p) { if (this.program) { this.program.paused = p; if (!p && !this.program.waiting) this.advance(); this.notify(true); } }

  stopProgram(reason) {
    if (!this.program) return;
    this.program = null;
    this.robot.stop(false);
    if (reason) this.log(reason, "error", reason === "Emergency stop pressed" ? "msg_estop" : null);
    else this.log("Program stopped", "info", "msg_stopped");
  }

  // ---------- step response test (PID / servo tuning) ----------
  runStepTestStart(joint, stepDeg) {
    const why = this.robot.canMove();
    if (why) return this.log(why, "error");
    if (this.robot.busy) return this.log("Wait for the arm to stop first", "error");
    const q0 = this.robot.q.slice();
    const target = q0.slice();
    target[joint] += stepDeg * RAD;
    const jn = this.spec.joints[joint];
    if (target[joint] > jn.max || target[joint] < jn.min) return this.log(`${jn.name}: a ${stepDeg} deg step would pass the joint limit. Move it first.`, "error");
    // A raw step on the reference: no trajectory, so the controller's own response shows.
    this.robot.stepTesting = true;
    this.robot.qRef[joint] = target[joint];
    this.stepTest = { joint, start: this.robot.time, from: q0[joint], to: target[joint], samples: [], peak: q0[joint] };
    this.notify(true);
  }

  runStepTest() {
    const st = this.stepTest;
    if (!st) return;
    const t = this.robot.time - st.start;
    const q = this.robot.q[st.joint];
    st.samples.push([t, q * DEG]);
    const dir = Math.sign(st.to - st.from);
    if ((q - st.peak) * dir > 0) st.peak = q;
    if (t > 1.5 || this.robot.fault) {
      const span = st.to - st.from;
      const overshoot = Math.max(0, ((st.peak - st.to) / span) * 100);
      // settling: last time outside +-2% band
      let settle = 0;
      for (const [ts, qd] of st.samples) if (Math.abs(qd * RAD - st.to) > Math.abs(span) * 0.02) settle = ts;
      const final = Math.abs((q - st.to) * DEG);
      const res = { joint: st.joint, stepDeg: span * DEG, overshoot, settle, finalError: final, samples: st.samples.filter((_, i) => i % 2 === 0), gains: { kp: this.robot.gains.kp[st.joint], ki: this.robot.gains.ki[st.joint], kd: this.robot.gains.kd[st.joint] } };
      this.events.stepTests.push(res);
      this.stepTest = null;
      this.robot.stepTesting = false;
      this.log(`Step test ${this.spec.joints[st.joint].name}: overshoot ${overshoot.toFixed(1)}%, settles in ${settle.toFixed(2)} s, error ${final.toFixed(2)} deg`, "ok");
    }
  }

  // ---------- lesson checks read these ----------
  toolPos() { return forward(this.spec, this.robot.q).tool.p; }

  dispose() {
    cancelAnimationFrame(this.raf);
    this.program = null;
    this.clearGhosts();
    if (this.arm) this.arm.dispose();
    this.world.dispose();
    this.view.dispose();
  }
}
