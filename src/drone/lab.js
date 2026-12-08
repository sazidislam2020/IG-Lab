// The drone lab: owns the flight model, the 3D view and the Python runner, steps the model at a
// fixed 120 Hz, and hands React a small snapshot about 10 times a second.
import { Sim, SIM_DT, DroneError } from "./sim.js";
import { DroneView } from "./view.js";
import { missionById, rng, ROOMS } from "./missions.js";
import { runPython, loadPython, Halt, describe } from "./python.js";
import { runAsync } from "./pyasync.js";
import { Autopilot, MAVSDK_PY, MAVSDK_SUBMODULES } from "./autopilot.js";
import { Tello } from "./tello.js";

const cm = (v) => v / 100;
const deg = (v) => (v * Math.PI) / 180;

function checkDistance(v) {
  if (v < 0) throw new DroneError("err_negative");
  if (v > 1000) throw new DroneError("err_too_far");
  return v;
}

export class DroneLab {
  constructor(container, missionId, onChange) {
    this.view = new DroneView(container);
    this.onChange = onChange;
    this.console = [];
    this.running = false;
    this.stopFlag = false;
    this.code = "";
    this.speedCm = 50;
    this.mode = "kids"; // kids | tello | industrial
    this.timers = []; // { t, resolve } on the sim's clock (Industrial mode's asyncio.sleep and telemetry)
    this.aio = {}; // the Industrial runner's controls (stop)
    this.setMission(missionId);
    this.acc = 0;
    this.last = performance.now();
    this.uiClock = 0;
    this.raf = requestAnimationFrame(this.frame);
  }

  setMission(id) {
    this.stop();
    this.kidsMission = id;
    if (this.mode === "kids") this.mission = missionById(id);
    this.reset();
  }

  /** Kids, Tello or Industrial: Tello and Industrial fly in their own practice rooms. */
  setMode(mode) {
    if (mode === this.mode && this.sim) return;
    this.stop();
    this.mode = mode;
    this.mission = mode === "kids" ? missionById(this.kidsMission) : ROOMS[mode];
    this.console = [];
    this.reset();
  }

  // the sim's clock: seconds of flight, paused with the tab
  now() {
    return this.sim.time;
  }

  after(seconds) {
    return new Promise((resolve) => this.timers.push({ t: this.sim.time + seconds, resolve }));
  }

  tickTimers() {
    if (!this.timers.length) return;
    const t = this.sim.time + 1e-9;
    const due = this.timers.filter((x) => x.t <= t);
    if (!due.length) return;
    this.timers = this.timers.filter((x) => x.t > t);
    for (const x of due) x.resolve();
  }

  /** Put the drone back on its pad and rebuild the room (new random layout where a mission has one). */
  reset() {
    this.seed = (Math.random() * 2 ** 31) | 0;
    const world = this.mission.build(rng(this.seed));
    if (this.sim) this.sim.reset(world);
    else this.sim = new Sim(world);
    this.sim.setSpeed(cm(this.speedCm));
    this.timers = [];
    this.wind = false;
    this.ap = this.mode === "industrial" ? new Autopilot(this) : null;
    this.tello = this.mode === "tello" ? new Tello(this) : null;
    this.view.build(world);
    this.notify();
  }

  frame = (now) => {
    this.raf = requestAnimationFrame(this.frame);
    // up to 0.25 s per frame, so slow computers still fly in real time (a sleeping tab doesn't fast-forward)
    const dt = Math.min(0.25, (now - this.last) / 1000);
    this.last = now;
    this.acc += dt;
    let n = 0;
    while (this.acc >= SIM_DT && n < 32) {
      this.sim.step(SIM_DT);
      this.tickTimers();
      if (this.ap) this.ap.step();
      if (this.tello) this.tello.step();
      this.acc -= SIM_DT;
      n++;
    }
    if (n === 32) this.acc = 0;
    this.view.update(this.sim, dt);
    this.view.render();
    this.uiClock += dt;
    if (this.uiClock > 0.1) {
      this.uiClock = 0;
      this.notify();
    }
  };

  notify() {
    if (this.onChange) this.onChange(this.snapshot());
  }

  snapshot() {
    const s = this.sim;
    const [x, y] = s.positionCm();
    let missing = null;
    try {
      missing = s.events.byCode ? this.mission.check(s, this.code) : "need_run";
    } catch {
      missing = "need_run";
    }
    return {
      missionId: this.mission.id,
      x, y,
      z: s.heightCm(),
      heading: s.headingDeg(),
      battery: Math.round(s.battery),
      speed: Math.round(Math.hypot(...s.v) * 100),
      state: s.state,
      crash: s.crash,
      warning: s.warning,
      running: this.running,
      busy: s.busy,
      console: this.console.slice(-80),
      missionDone: !missing && !this.running,
      missing,
      wallX: s.world.wallX,
      holding: !!s.held,
      follow: this.view.follow,
      trail: this.view.showTrail,
      mode: this.mode,
      ned: this.ap ? this.nedSnap() : null,
      tello: this.tello ? { sdk: this.tello.sdk, mon: this.tello.mon, pad: this.tello.padBelow()?.id || null } : null,
    };
  }

  nedSnap() {
    const q = this.ap.ned();
    const r2 = (v) => Math.round(v * 100) / 100;
    return {
      n: r2(q.n), e: r2(q.e), d: r2(q.d), yaw: Math.round(q.yaw) % 360,
      speed: r2(Math.hypot(q.vn, q.ve, q.vd)),
      flightMode: this.ap.mode, armed: this.ap.armed, connected: this.ap.connected,
      wind: this.wind,
    };
  }

  log(entry) {
    this.console.push({ ...entry, id: (this.logId = (this.logId || 0) + 1) });
    if (this.console.length > 200) this.console.splice(0, this.console.length - 200);
    this.notify();
  }

  // ---------- the commands students can call, in student units (cm, degrees, seconds)
  api() {
    const s = this.sim;
    const move = (dx, dy, dz) => s.move(dx, dy, dz);
    const say = (text) => this.log({ kind: "cmd", text });
    return {
      takeoff: { args: [0, 0], fn: () => (say("takeoff()"), s.takeoff()) },
      land: { args: [0, 0], fn: () => (say("land()"), s.land()) },
      forward: { args: [1, 1], numbers: true, example: 100, fn: (d) => (say(`forward(${d})`), move(cm(checkDistance(d)), 0, 0)) },
      back: { args: [1, 1], numbers: true, example: 100, fn: (d) => (say(`back(${d})`), move(-cm(checkDistance(d)), 0, 0)) },
      left: { args: [1, 1], numbers: true, example: 100, fn: (d) => (say(`left(${d})`), move(0, cm(checkDistance(d)), 0)) },
      right: { args: [1, 1], numbers: true, example: 100, fn: (d) => (say(`right(${d})`), move(0, -cm(checkDistance(d)), 0)) },
      up: { args: [1, 1], numbers: true, example: 50, fn: (d) => (say(`up(${d})`), move(0, 0, cm(checkDistance(d)))) },
      down: { args: [1, 1], numbers: true, example: 50, fn: (d) => (say(`down(${d})`), move(0, 0, -cm(checkDistance(d)))) },
      turn_left: { args: [1, 1], numbers: true, example: 90, fn: (a) => (say(`turn_left(${a})`), s.turn(deg(a))) },
      turn_right: { args: [1, 1], numbers: true, example: 90, fn: (a) => (say(`turn_right(${a})`), s.turn(-deg(a))) },
      fly_to: {
        args: [3, 3], numbers: true, example: "300, 150, 100",
        fn: (x, y, z) => {
          say(`fly_to(${x}, ${y}, ${z})`);
          if (z < 0) throw new DroneError("err_negative");
          return s.flyTo(cm(x), cm(y), cm(z));
        },
      },
      hover: { args: [1, 1], numbers: true, example: 2, fn: (t) => (say(`hover(${t})`), s.hover(Math.min(t, 30))) },
      pick: { args: [0, 0], fn: () => (say("pick()"), s.pick()) },
      drop: { args: [0, 0], fn: () => (say("drop()"), s.drop()) },
      set_speed: {
        args: [1, 1], numbers: true, example: 50,
        fn: (v) => {
          say(`set_speed(${v})`);
          if (v < 10 || v > 100) throw new DroneError("err_speed");
          this.speedCm = v;
          s.setSpeed(cm(v));
        },
      },
      height: { args: [0, 0], sensor: true, fn: () => s.heightCm() },
      distance_ahead: { args: [0, 0], sensor: true, fn: () => s.distanceAheadCm() },
      color_below: { args: [0, 0], sensor: true, fn: () => s.colorBelow() },
      position: { args: [0, 0], sensor: true, fn: () => s.positionCm() },
      heading: { args: [0, 0], sensor: true, fn: () => s.headingDeg() },
      battery: { args: [0, 0], sensor: true, fn: () => Math.round(s.battery) },
      holding: { args: [0, 0], sensor: true, fn: () => !!s.held },
    };
  }

  /** Reset the mission, then run a program. Resolves when it ends. */
  async run(code) {
    if (this.running) return;
    if (this.mode === "industrial") return this.runIndustrial(code);
    this.code = code;
    this.reset();
    this.console = [];
    this.running = true;
    this.stopFlag = false;
    this.sim.events.byCode = true;
    this.log({ kind: "sys", key: "log_started" });
    let result;
    try {
      result = await runPython(code, this.mode === "tello" ? this.telloApi() : this.api(), {
        onPrint: (t) => {
          const text = t.replace(/\n$/, "");
          if (text !== "" || t === "\n") this.log({ kind: "out", text });
        },
        shouldStop: () => this.stopFlag,
      });
    } catch {
      result = { ok: false, error: { type: "load" } };
    }
    this.running = false;
    if (this.stopFlag || result.halted) {
      this.log({ kind: "sys", key: "log_stopped" });
    } else if (result.ok) {
      this.log({ kind: "sys", key: this.sim.flying ? "log_done_flying" : "log_done" });
    } else {
      this.log({ kind: "err", error: result.error });
    }
    this.notify();
  }

  stop() {
    if (!this.running) return;
    this.stopFlag = true;
    this.aio.stop?.();
    this.sim.halt(new DroneError("halt"));
    if (this.ap && this.ap.inAir) this.ap.mode = "HOLD";
  }

  // ---------- Tello mode: one command, send("forward 50"), which returns the drone's reply
  telloApi() {
    return {
      send: {
        args: [1, 1],
        fn: (text) => {
          if (typeof text !== "string") throw new DroneError("err_send_text");
          return this.tello.send(text);
        },
      },
    };
  }

  // ---------- Industrial mode: async Python with the lab's asyncio and MAVSDK
  async runIndustrial(code) {
    this.code = code;
    this.reset();
    this.console = [];
    this.running = true;
    this.stopFlag = false;
    this.sim.events.byCode = true;
    this.log({ kind: "sys", key: "log_started" });
    let result;
    try {
      const Sk = await loadPython();
      result = await runAsync(Sk, code, {
        modules: { "mavsdk/__init__.py": MAVSDK_PY, ...MAVSDK_SUBMODULES },
        builtins: { _mav: (name, ...args) => this.ap.call(name, args) },
        clock: { now: () => this.now(), after: (s) => this.after(s) },
        onPrint: (t) => {
          const text = t.replace(/\n$/, "");
          if (text !== "" || t === "\n") this.log({ kind: "out", text });
        },
        onTaskError: (error) => this.log({ kind: "err", error, task: true }),
        shouldStop: () => this.stopFlag,
        control: this.aio,
        Halt,
        describe,
        idleLimitMs: 5000,
      });
    } catch (e) {
      console.error(e);
      result = { ok: false, error: { type: "load" } };
    }
    this.aio = {};
    this.running = false;
    if (this.stopFlag || result.halted) {
      this.log({ kind: "sys", key: "log_stopped" });
    } else if (result.ok) {
      if (result.exit) this.log({ kind: "out", text: result.exit });
      const ap = this.ap;
      const key = !ap.inAir ? "log_done" : ap.mode === "RETURN_TO_LAUNCH" || ap.mode === "LAND" ? "log_done_ap" : "log_done_flying_ind";
      this.log({ kind: "sys", key, vars: { mode: ap.mode } });
    } else {
      this.log({ kind: "err", error: result.error });
    }
    this.afterProgram();
    this.notify();
  }

  /** The program ended while the drone was in offboard: the setpoints stop, so PX4 holds, then lands. */
  afterProgram() {
    const ap = this.ap;
    if (!ap || ap.mode !== "OFFBOARD" || !ap.inAir) return;
    this.log({ kind: "warn", key: "log_ap_offboard_lost" });
    ap.mode = "HOLD";
    this.sim.cmdHold();
    const sim = this.sim;
    this.after(3).then(() => {
      if (this.sim === sim && ap === this.ap && ap.mode === "HOLD" && ap.inAir && !this.running) {
        ap.mode = "LAND";
        sim.cmdLand();
      }
    });
  }

  /** Industrial mode's test buttons: set the battery, or turn the wind on and off. */
  inject(what) {
    const s = this.sim;
    if (what === "wind") {
      this.wind = !this.wind;
      s.wind = this.wind ? [0.7, -0.9] : [0, 0];
      this.log({ kind: "warn", key: this.wind ? "log_wind_on" : "log_wind_off" });
    } else if (what.startsWith("batt")) {
      const v = Number(what.slice(4));
      s.battery = Math.min(s.battery, v);
      this.log({ kind: "warn", key: "log_batt_set", vars: { v } });
    }
    this.notify();
  }

  // ---------- manual flying (the Fly tab); these do not count for missions
  manual(name, ...args) {
    if (this.running) return;
    this.sim.events.byCode = false;
    const spec = this.api()[name];
    let p;
    try {
      p = spec.fn(...args);
    } catch (e) {
      this.log({ kind: "err", error: { type: "drone", key: e.key || "err_busy", vars: e.vars || {} } });
      return;
    }
    Promise.resolve(p).catch((e) => {
      if (e?.key && e.key !== "halt") this.log({ kind: "err", error: { type: "drone", key: e.key, vars: e.vars || {} } });
    });
  }

  setFollow(on) {
    this.view.follow = on;
    if (!on) this.view.resetCamera();
    this.notify();
  }

  setTrail(on) {
    this.view.showTrail = on;
    this.notify();
  }

  dispose() {
    this.stopFlag = true;
    cancelAnimationFrame(this.raf);
    this.view.dispose();
  }
}
