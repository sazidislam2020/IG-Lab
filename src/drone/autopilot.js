// A small PX4-like autopilot over the drone lab's flight model, for Industrial mode. The student's program
// talks to it through the lab's copy of MAVSDK-Python (MAVSDK_PY below). Like a real autopilot:
//  - commands are accepted (or denied) at once; the program reads telemetry to know when the drone got there;
//  - it must be connected and healthy before it arms, and armed before it takes off;
//  - offboard needs a setpoint before start(), and keeps flying the last setpoint;
//  - failsafes: low battery (warn 25 %, return to launch 15 %, land 8 %) and a geofence (hold, then return).
// Frames: the lab's x forward, y left, z up (from the home pad) become NED: north = x, east = -y, down = -z.
// NED yaw grows clockwise (a compass); the lab's yaw grows anticlockwise.

import { SIM_DT } from "./sim.js";

const RAD = Math.PI / 180;
const wrap360 = (d) => ((d % 360) + 360) % 360;

export const FLIGHT_MODES = ["UNKNOWN", "READY", "TAKEOFF", "HOLD", "MISSION", "RETURN_TO_LAUNCH", "LAND", "OFFBOARD", "FOLLOW_ME", "MANUAL", "ALTCTL", "POSCTL", "ACRO", "STABILIZED", "RATTITUDE"];

class MavError extends Error {
  constructor(kind, result, text) {
    super(`${result}: ${text}`);
    this.kind = kind; // action | offboard | gripper | telemetry
    this.result = result;
  }
}

export class Autopilot {
  /** lab: { sim, now(), after(s), log(entry) } */
  constructor(lab) {
    this.lab = lab;
    this.reset();
  }

  get sim() {
    return this.lab.sim;
  }

  reset() {
    this.connected = false;
    this.connectedAt = 0;
    this.armed = false;
    this.armedAt = 0;
    this.mode = "READY";
    this.takeoffAlt = 2.5; // m, PX4's MIS_TAKEOFF_ALT
    this.maxSpeed = 2.0; // m/s for position moves
    this.setpoint = null; // { kind: "vel" | "pos" | "body", ... }
    this.rtl = null; // return-to-launch phase
    this.batteryWarned = false;
    this.fenceBreached = false;
    this.landedAt = null;
    const s = this.sim;
    s.autoLandAt = 3; // the sim's own last-chance landing; the autopilot's failsafes come first
    s.speed = this.maxSpeed;
    s.maxClimb = 1.2;
  }

  note(key, vars, kind = "warn") {
    this.lab.log({ kind, key, vars });
  }

  // ---------------------------------------------------------------- frames
  home() {
    return this.sim.world.home || [0, 0];
  }

  ned() {
    const s = this.sim, h = this.home();
    return {
      n: s.p[0] - h[0], e: -(s.p[1] - h[1]), d: -s.p[2],
      vn: s.v[0], ve: -s.v[1], vd: -s.v[2],
      yaw: wrap360(-s.yaw / RAD),
    };
  }

  toRoom(n, e, d) {
    const h = this.home();
    return [h[0] + n, h[1] - e, -d];
  }

  get inAir() {
    const s = this.sim;
    return (s.state === "flying" || s.state === "landing" || s.state === "spinup") && s.p[2] > 0.05;
  }

  get healthy() {
    return this.connected && this.lab.now() - this.connectedAt >= 1.5;
  }

  // ---------------------------------------------------------------- the loop (called every sim step)
  step() {
    const s = this.sim;
    if (!this.connected) return;
    const t = this.lab.now();
    if (s.state === "crashed") {
      this.armed = false;
      this.mode = "READY";
      return;
    }
    // landed: disarm a moment later, as PX4 does
    if (s.state === "landed") {
      if (this.armed && this.mode !== "READY" && this.mode !== "HOLD") {
        this.landedAt ??= t;
        if (t - this.landedAt > 1.0) this.disarmNow("log_ap_landed");
      } else if (this.armed && t - this.armedAt > 10) {
        this.disarmNow("log_ap_auto_disarm");
      }
    } else this.landedAt = null;

    if (this.mode === "TAKEOFF" && s.state === "flying" && Math.abs(s.p[2] - this.takeoffAlt) < 0.08) this.mode = "HOLD";

    // offboard: fly the last setpoint (MAVSDK keeps sending it)
    if (this.mode === "OFFBOARD" && this.setpoint && s.state === "flying") this.applySetpoint();

    // return to launch: go home at the current height (at least 1.5 m), then land
    if (this.mode === "RETURN_TO_LAUNCH" && this.rtl && s.state === "flying") {
      const h = this.home();
      if (this.rtl === "go" && Math.hypot(s.p[0] - h[0], s.p[1] - h[1]) < 0.1 && Math.hypot(...s.v) < 0.2) {
        this.rtl = "land";
        s.cmdLand();
      }
    }

    // failsafes
    if (this.armed && this.inAir) {
      const b = s.battery;
      if (b <= 8 && this.mode !== "LAND") {
        this.note("log_ap_batt_land");
        this.mode = "LAND";
        s.cmdLand();
      } else if (b <= 15 && this.mode !== "LAND" && this.mode !== "RETURN_TO_LAUNCH") {
        this.note("log_ap_batt_rtl");
        this.startRtl();
      } else if (b <= 25 && !this.batteryWarned) {
        this.batteryWarned = true;
        this.note("log_ap_batt_warn");
      }
      const f = s.world.fence;
      if (f && !this.fenceBreached && this.mode !== "LAND") {
        // like PX4's breach prediction: where the drone would stop if it braked now
        const sp = Math.hypot(...s.v), look = sp / 4 + 0.1;
        const p = s.p.map((v, k) => v + s.v[k] * look);
        if (p[0] < f.x[0] || p[0] > f.x[1] || p[1] < f.y[0] || p[1] > f.y[1] || p[2] > f.z) {
          this.fenceBreached = true;
          this.note("log_ap_fence");
          this.startRtl();
        }
      }
    }
    if (this.fenceBreached && !this.inAir) this.fenceBreached = false;
  }

  applySetpoint() {
    const s = this.sim, sp = this.setpoint;
    if (sp.kind === "vel") s.cmdVelocity([sp.n, -sp.e, -sp.d], -sp.yaw * RAD);
    else if (sp.kind === "pos") {
      s.speed = this.maxSpeed;
      s.cmdPosition(this.toRoom(sp.n, sp.e, sp.d), -sp.yaw * RAD);
    } else if (sp.kind === "body") {
      // forward, right, down in the drone's own frame, and a turn rate (clockwise, like a compass)
      const c = Math.cos(s.yaw), si = Math.sin(s.yaw);
      const vx = sp.f * c + sp.r * si, vy = sp.f * si - sp.r * c;
      s.cmdVelocity([vx, vy, -sp.d], s.target.yaw - sp.rate * RAD * SIM_DT);
    }
  }

  startRtl() {
    const s = this.sim, h = this.home();
    this.mode = "RETURN_TO_LAUNCH";
    this.rtl = "go";
    s.speed = this.maxSpeed;
    s.cmdPosition([h[0], h[1], Math.max(s.p[2], 1.5)], s.yaw);
  }

  disarmNow(key) {
    this.armed = false;
    this.mode = "READY";
    this.setpoint = null;
    if (key) this.note(key, {}, "sys");
  }

  // ---------------------------------------------------------------- commands (from the program)
  deny(kind, result, text) {
    throw new MavError(kind, result, text);
  }

  /** A short delay, like a command's round trip to a real autopilot. */
  ack(value = null, s = 0.1) {
    return this.lab.after(s).then(() => value);
  }

  connect(address) {
    if (!this.connected) {
      this.connected = true;
      this.connectedAt = this.lab.now();
      this.note("log_ap_connected", { address: address || "udp://:14540" }, "sys");
    }
    return this.ack(null, 0.3);
  }

  needConnected() {
    if (!this.connected) throw new MavError("action", "NO_SYSTEM", "not connected: await drone.connect() first");
  }

  arm() {
    this.needConnected();
    const s = this.sim;
    if (s.state === "crashed") this.deny("action", "COMMAND_DENIED", "the drone crashed");
    if (!this.healthy) this.deny("action", "COMMAND_DENIED", "not ready to arm: wait for health");
    if (s.battery < 15) this.deny("action", "COMMAND_DENIED", "battery too low to arm");
    if (!this.armed) {
      this.armed = true;
      this.armedAt = this.lab.now();
      if (!this.inAir) this.mode = "HOLD";
    }
    return this.ack(null, 0.2);
  }

  disarm() {
    this.needConnected();
    if (this.inAir) this.deny("action", "COMMAND_DENIED", "cannot disarm in the air: land first");
    this.disarmNow();
    return this.ack();
  }

  setTakeoffAltitude(m) {
    if (typeof m !== "number" || !(m > 0)) this.deny("action", "COMMAND_DENIED", "altitude must be more than 0 m");
    this.takeoffAlt = Math.min(m, this.sim.world.room.z - 0.5);
    return this.ack(null, 0.05);
  }

  getTakeoffAltitude() {
    return this.ack(this.takeoffAlt, 0.05);
  }

  setMaximumSpeed(v) {
    if (typeof v !== "number" || !(v > 0)) this.deny("action", "COMMAND_DENIED", "speed must be more than 0 m/s");
    this.maxSpeed = Math.min(v, 3);
    this.sim.speed = this.maxSpeed;
    return this.ack(null, 0.05);
  }

  takeoff() {
    this.needConnected();
    const s = this.sim;
    if (!this.armed) this.deny("action", "COMMAND_DENIED", "not armed: arm first");
    if (s.battery < 15) this.deny("action", "COMMAND_DENIED", "battery too low");
    this.mode = "TAKEOFF";
    this.rtl = null;
    s.cmdTakeoff(this.takeoffAlt);
    return this.ack();
  }

  land() {
    this.needConnected();
    if (!this.armed) this.deny("action", "COMMAND_DENIED", "not armed");
    this.mode = "LAND";
    this.rtl = null;
    this.sim.cmdLand();
    return this.ack();
  }

  hold() {
    this.needConnected();
    if (!this.armed) this.deny("action", "COMMAND_DENIED", "not armed");
    this.mode = "HOLD";
    this.rtl = null;
    if (this.inAir) this.sim.cmdHold();
    return this.ack();
  }

  returnToLaunch() {
    this.needConnected();
    if (!this.armed) this.deny("action", "COMMAND_DENIED", "not armed");
    if (!this.inAir) this.deny("action", "COMMAND_DENIED", "not in the air");
    this.startRtl();
    return this.ack();
  }

  // offboard
  setSetpoint(sp) {
    this.needConnected();
    for (const v of Object.values(sp)) if (typeof v === "number" && !Number.isFinite(v)) this.deny("offboard", "COMMAND_DENIED", "setpoint values must be numbers");
    this.setpoint = sp;
    if (this.mode === "OFFBOARD" && this.sim.state === "flying") this.applySetpoint();
    return this.ack(null, 0.02);
  }

  offboardStart() {
    this.needConnected();
    if (!this.setpoint) this.deny("offboard", "NO_SETPOINT_SET", "send a setpoint before start()");
    if (!this.armed) this.deny("offboard", "COMMAND_DENIED", "not armed");
    if (!this.inAir) this.deny("offboard", "COMMAND_DENIED", "take off first");
    this.mode = "OFFBOARD";
    this.rtl = null;
    this.applySetpoint();
    return this.ack();
  }

  offboardStop() {
    this.needConnected();
    if (this.mode === "OFFBOARD") {
      this.mode = "HOLD";
      if (this.inAir) this.sim.cmdHold();
    }
    return this.ack();
  }

  offboardActive() {
    return this.mode === "OFFBOARD";
  }

  // gripper: release drops one parcel, grab hooks a box from close above (as in the kids' pick())
  async release() {
    this.needConnected();
    try {
      await this.sim.drop();
    } catch (e) {
      throw new MavError("gripper", "FAILED", e.key === "err_no_parcel" ? "nothing to release" : "release failed");
    }
  }

  async grab() {
    this.needConnected();
    try {
      await this.sim.pick();
    } catch (e) {
      const why = { err_nothing_below: "no box below", err_pick_high: "too high: come down to 40 cm or lower", err_holding: "already holding a box", err_on_ground: "take off first" }[e.key] || "grab failed";
      throw new MavError("gripper", "FAILED", why);
    }
  }

  // telemetry samples
  sample(name) {
    const s = this.sim;
    if (name !== "connection_state") this.needConnected();
    switch (name) {
      case "connection_state": return [this.connected];
      case "health": {
        const ok = this.healthy;
        return [ok, ok, ok, ok && s.battery >= 15 && s.state !== "crashed"];
      }
      case "position_velocity_ned": {
        const q = this.ned();
        return [q.n, q.e, q.d, q.vn, q.ve, q.vd];
      }
      case "battery": return [s.battery, 12.6 * (0.8 + 0.2 * s.battery / 100)];
      case "in_air": return this.inAir;
      case "armed": return this.armed;
      case "flight_mode": return this.mode;
      case "heading": return this.ned().yaw;
      case "landed_state": return s.state === "landed" ? "ON_GROUND" : s.state === "landing" ? "LANDING" : s.state === "spinup" ? "TAKING_OFF" : this.inAir ? "IN_AIR" : "ON_GROUND";
      default: throw new MavError("telemetry", "UNKNOWN", "no stream " + name);
    }
  }

  /** The builtin the Python module calls: _mav(name, ...args) -> ["ok", value] or ["err", kind, text]. */
  call(name, args) {
    const run = () => {
      switch (name) {
        case "connect": return this.connect(args[0]);
        case "arm": return this.arm();
        case "disarm": return this.disarm();
        case "set_takeoff_altitude": return this.setTakeoffAltitude(args[0]);
        case "get_takeoff_altitude": return this.getTakeoffAltitude();
        case "set_maximum_speed": return this.setMaximumSpeed(args[0]);
        case "takeoff": return this.takeoff();
        case "land": return this.land();
        case "hold": return this.hold();
        case "return_to_launch": return this.returnToLaunch();
        case "sp_vel": return this.setSetpoint({ kind: "vel", n: args[0], e: args[1], d: args[2], yaw: args[3] });
        case "sp_pos": return this.setSetpoint({ kind: "pos", n: args[0], e: args[1], d: args[2], yaw: args[3] });
        case "sp_body": return this.setSetpoint({ kind: "body", f: args[0], r: args[1], d: args[2], rate: args[3] });
        case "offboard_start": return this.offboardStart();
        case "offboard_stop": return this.offboardStop();
        case "offboard_active": return this.ack(this.offboardActive(), 0.02);
        case "grab": return this.grab();
        case "release": return this.release();
        case "sample": return this.sample(args[0]);
        case "next": {
          // the next sample of a stream, at its rate
          const rate = { position_velocity_ned: 10, heading: 10, battery: 1, health: 1, connection_state: 1, in_air: 2, armed: 2, flight_mode: 2, landed_state: 2 }[args[0]] || 1;
          if (args[0] !== "connection_state") this.needConnected();
          return this.lab.after(1 / rate).then(() => this.sample(args[0]));
        }
        default: throw new MavError("action", "UNSUPPORTED", name + " is not in the lab's MAVSDK");
      }
    };
    const fail = (e) => {
      if (e instanceof MavError) return ["err", e.kind, e.message];
      throw e;
    };
    try {
      const out = run();
      if (out && typeof out.then === "function") return out.then((v) => ["ok", v ?? null], fail);
      return ["ok", out ?? null];
    } catch (e) {
      return fail(e);
    }
  }
}

// The lab's copy of MAVSDK-Python: only a small part, with the real names and argument order.
export const MAVSDK_PY = `# A small copy of MAVSDK-Python for the Ignite Lab drone lab.
# Names and argument order match the real library (mavsdk.io), so programs move over with little change.

class ActionError(RuntimeError):
    pass

class OffboardError(RuntimeError):
    pass

class GripperError(RuntimeError):
    pass

class TelemetryError(RuntimeError):
    pass

_ERRORS = {"action": ActionError, "offboard": OffboardError, "gripper": GripperError, "telemetry": TelemetryError}

def _call(name, *args):
    r = _mav(name, *args)
    if r[0] != "ok":
        raise _ERRORS[r[1]](r[2])
    return r[1]

def _num(x, what):
    if not isinstance(x, (int, float)) or isinstance(x, bool):
        raise TypeError(what + " must be a number, not " + type(x).__name__)
    return float(x)

class VelocityNedYaw:
    def __init__(self, north_m_s, east_m_s, down_m_s, yaw_deg):
        self.north_m_s = _num(north_m_s, "north_m_s")
        self.east_m_s = _num(east_m_s, "east_m_s")
        self.down_m_s = _num(down_m_s, "down_m_s")
        self.yaw_deg = _num(yaw_deg, "yaw_deg")
    def __repr__(self):
        return "VelocityNedYaw(north_m_s=%s, east_m_s=%s, down_m_s=%s, yaw_deg=%s)" % (self.north_m_s, self.east_m_s, self.down_m_s, self.yaw_deg)

class PositionNedYaw:
    def __init__(self, north_m, east_m, down_m, yaw_deg):
        self.north_m = _num(north_m, "north_m")
        self.east_m = _num(east_m, "east_m")
        self.down_m = _num(down_m, "down_m")
        self.yaw_deg = _num(yaw_deg, "yaw_deg")
    def __repr__(self):
        return "PositionNedYaw(north_m=%s, east_m=%s, down_m=%s, yaw_deg=%s)" % (self.north_m, self.east_m, self.down_m, self.yaw_deg)

class VelocityBodyYawspeed:
    def __init__(self, forward_m_s, right_m_s, down_m_s, yawspeed_deg_s):
        self.forward_m_s = _num(forward_m_s, "forward_m_s")
        self.right_m_s = _num(right_m_s, "right_m_s")
        self.down_m_s = _num(down_m_s, "down_m_s")
        self.yawspeed_deg_s = _num(yawspeed_deg_s, "yawspeed_deg_s")

class PositionNed:
    def __init__(self, north_m, east_m, down_m):
        self.north_m, self.east_m, self.down_m = north_m, east_m, down_m
    def __repr__(self):
        return "PositionNed(north_m=%.2f, east_m=%.2f, down_m=%.2f)" % (self.north_m, self.east_m, self.down_m)

class VelocityNed:
    def __init__(self, north_m_s, east_m_s, down_m_s):
        self.north_m_s, self.east_m_s, self.down_m_s = north_m_s, east_m_s, down_m_s
    def __repr__(self):
        return "VelocityNed(north_m_s=%.2f, east_m_s=%.2f, down_m_s=%.2f)" % (self.north_m_s, self.east_m_s, self.down_m_s)

class PositionVelocityNed:
    def __init__(self, position, velocity):
        self.position, self.velocity = position, velocity
    def __repr__(self):
        return "PositionVelocityNed(position=%r, velocity=%r)" % (self.position, self.velocity)

class Battery:
    def __init__(self, remaining_percent, voltage_v):
        self.remaining_percent, self.voltage_v = remaining_percent, voltage_v
    def __repr__(self):
        return "Battery(remaining_percent=%.1f, voltage_v=%.2f)" % (self.remaining_percent, self.voltage_v)

class Health:
    def __init__(self, is_global_position_ok, is_home_position_ok, is_local_position_ok, is_armable):
        self.is_global_position_ok = is_global_position_ok
        self.is_home_position_ok = is_home_position_ok
        self.is_local_position_ok = is_local_position_ok
        self.is_armable = is_armable
        self.is_gyrometer_calibration_ok = True
        self.is_accelerometer_calibration_ok = True
        self.is_magnetometer_calibration_ok = True
    def __repr__(self):
        return "Health(is_global_position_ok=%s, is_home_position_ok=%s, is_armable=%s)" % (self.is_global_position_ok, self.is_home_position_ok, self.is_armable)

class Heading:
    def __init__(self, heading_deg):
        self.heading_deg = heading_deg
    def __repr__(self):
        return "Heading(heading_deg=%.1f)" % self.heading_deg

class ConnectionState:
    def __init__(self, is_connected):
        self.is_connected = is_connected

class _Named:
    def __init__(self, name):
        self.name = name
    def __eq__(self, other):
        return isinstance(other, _Named) and other.name == self.name
    def __ne__(self, other):
        return not self.__eq__(other)
    def __hash__(self):
        return hash(self.name)
    def __str__(self):
        return self.name
    def __repr__(self):
        return self.name

class FlightMode(_Named):
    pass

for _n in ["UNKNOWN", "READY", "TAKEOFF", "HOLD", "MISSION", "RETURN_TO_LAUNCH", "LAND", "OFFBOARD", "FOLLOW_ME",
           "MANUAL", "ALTCTL", "POSCTL", "ACRO", "STABILIZED", "RATTITUDE"]:
    setattr(FlightMode, _n, FlightMode(_n))

class LandedState(_Named):
    pass

for _n in ["UNKNOWN", "ON_GROUND", "IN_AIR", "TAKING_OFF", "LANDING"]:
    setattr(LandedState, _n, LandedState(_n))

class _Stream:
    def __init__(self, name, make):
        self.name = name
        self.make = make
        self.first = True
    def __iter__(self):
        return self
    def __next__(self):
        if self.first:
            self.first = False
            return self.make(_call("sample", self.name))
        return self.make(_call("next", self.name))

def _pv(r):
    return PositionVelocityNed(PositionNed(r[0], r[1], r[2]), VelocityNed(r[3], r[4], r[5]))

class Telemetry:
    def health(self):
        return _Stream("health", lambda r: Health(r[0], r[1], r[2], r[3]))
    def position_velocity_ned(self):
        return _Stream("position_velocity_ned", _pv)
    def battery(self):
        return _Stream("battery", lambda r: Battery(r[0], r[1]))
    def in_air(self):
        return _Stream("in_air", lambda r: r)
    def armed(self):
        return _Stream("armed", lambda r: r)
    def flight_mode(self):
        return _Stream("flight_mode", lambda r: getattr(FlightMode, r))
    def heading(self):
        return _Stream("heading", lambda r: Heading(r))
    def landed_state(self):
        return _Stream("landed_state", lambda r: getattr(LandedState, r))

class Action:
    async def arm(self):
        _call("arm")
    async def disarm(self):
        _call("disarm")
    async def set_takeoff_altitude(self, altitude):
        _call("set_takeoff_altitude", _num(altitude, "altitude"))
    async def get_takeoff_altitude(self):
        return _call("get_takeoff_altitude")
    async def set_maximum_speed(self, speed):
        _call("set_maximum_speed", _num(speed, "speed"))
    async def takeoff(self):
        _call("takeoff")
    async def land(self):
        _call("land")
    async def hold(self):
        _call("hold")
    async def return_to_launch(self):
        _call("return_to_launch")

class Offboard:
    async def set_velocity_ned(self, velocity_ned_yaw):
        v = velocity_ned_yaw
        if not isinstance(v, VelocityNedYaw):
            raise TypeError("set_velocity_ned() needs a VelocityNedYaw")
        _call("sp_vel", v.north_m_s, v.east_m_s, v.down_m_s, v.yaw_deg)
    async def set_position_ned(self, position_ned_yaw):
        p = position_ned_yaw
        if not isinstance(p, PositionNedYaw):
            raise TypeError("set_position_ned() needs a PositionNedYaw")
        _call("sp_pos", p.north_m, p.east_m, p.down_m, p.yaw_deg)
    async def set_velocity_body(self, velocity_body_yawspeed):
        v = velocity_body_yawspeed
        if not isinstance(v, VelocityBodyYawspeed):
            raise TypeError("set_velocity_body() needs a VelocityBodyYawspeed")
        _call("sp_body", v.forward_m_s, v.right_m_s, v.down_m_s, v.yawspeed_deg_s)
    async def start(self):
        _call("offboard_start")
    async def stop(self):
        _call("offboard_stop")
    async def is_active(self):
        return _call("offboard_active")

class Gripper:
    async def grab(self, instance=1):
        _call("grab")
    async def release(self, instance=1):
        _call("release")

class Core:
    def connection_state(self):
        return _Stream("connection_state", lambda r: ConnectionState(r[0]))

class System:
    def __init__(self, mavsdk_server_address=None, port=50051, sysid=245, compid=190):
        self.action = Action()
        self.offboard = Offboard()
        self.telemetry = Telemetry()
        self.gripper = Gripper()
        self.core = Core()
    async def connect(self, system_address="udp://:14540"):
        _call("connect", system_address)
`;

// submodules, so "from mavsdk.offboard import VelocityNedYaw" works as with the real library
export const MAVSDK_SUBMODULES = {
  "mavsdk/offboard.py": "from mavsdk import VelocityNedYaw, PositionNedYaw, VelocityBodyYawspeed, OffboardError\n",
  "mavsdk/action.py": "from mavsdk import ActionError\n",
  "mavsdk/telemetry.py": "from mavsdk import FlightMode, LandedState, PositionNed, VelocityNed, PositionVelocityNed, Battery, Health, Heading\n",
  "mavsdk/gripper.py": "from mavsdk import GripperError\n",
};
