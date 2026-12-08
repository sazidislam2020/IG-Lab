// Tello mode: the Tello SDK's text commands (as sent over UDP to port 8889), flown by the lab's flight model.
// send("forward 50") waits like the real drone does, then gives its reply: "ok", "error", a number, or
// "timeout" when the drone is not in SDK mode yet (send "command" first). The real limits apply: moves 20 to
// 500 cm, speed 10 to 100 cm/s, turns 1 to 360 degrees. Tello EDU mission pads: "mon", then "go x y z speed m1".
// A real Tello lands by itself after 15 seconds without a command; so does this one.

const cm = (v) => v / 100;
const RAD = Math.PI / 180;
const PAD_SEEN = 0.6; // m: a pad counts as seen when the drone is this close above it, and under 2 m high

const isInt = (s) => /^-?\d+$/.test(s);

export class Tello {
  /** lab: { sim, now(), log(entry) } */
  constructor(lab) {
    this.lab = lab;
    this.reset();
  }

  get sim() {
    return this.lab.sim;
  }

  reset() {
    this.sdk = false;
    this.mon = false;
    this.speedCm = 50; // cm/s until a "speed" command
    this.last = null; // time of the last command, for the 15 s auto-land
    this.flightStart = null;
    this.sim.setSpeed(cm(this.speedCm));
  }

  /** Called every sim step. */
  step() {
    const s = this.sim;
    if (s.state === "flying" && !s.busy && this.last != null && this.lab.now() - this.last > 15) {
      this.last = null;
      this.lab.log({ kind: "warn", key: "log_tello_idle_land" });
      s.land().catch(() => {});
    }
    if (s.state === "landed") this.flightStart = null;
  }

  /** The pad under the drone (when mon is on), or null. */
  padBelow() {
    const s = this.sim;
    if (!this.mon || s.p[2] > 2) return null;
    let best = null;
    for (const p of s.world.pads || []) {
      if (!/^m\d+$/.test(p.id)) continue;
      const d = Math.hypot(s.p[0] - p.p[0], s.p[1] - p.p[1]);
      if (d <= PAD_SEEN && (!best || d < best.d)) best = { pad: p, d };
    }
    return best?.pad || null;
  }

  /** One command. Resolves to the reply text. */
  async send(text) {
    const parts = String(text).trim().split(/\s+/).filter(Boolean);
    const word = (parts[0] || "").toLowerCase();
    const args = parts.slice(1);
    this.lab.log({ kind: "cmd", text: parts.join(" ") });
    const reply = await this.run(word, args).catch((e) => {
      if (e && e.key === "halt") throw e;
      return "error";
    });
    this.lab.log({ kind: "reply", text: String(reply) });
    return String(reply);
  }

  async run(word, args) {
    const s = this.sim;
    const now = this.lab.now();
    if (word === "command") {
      this.sdk = true;
      this.last = now;
      return "ok";
    }
    if (!this.sdk) {
      // a real Tello ignores everything until "command": the program waits, then gives up
      await this.lab.after(2);
      return "timeout";
    }
    this.last = now;
    const n = args.map(Number);
    const intsOk = (k) => args.length === k && args.every(isInt);
    if (s.state === "crashed") return "error";
    switch (word) {
      case "takeoff":
        if (s.state !== "landed") return "error";
        if (s.battery < 10) return "error";
        await s.takeoff();
        this.flightStart = this.lab.now();
        return "ok";
      case "land":
        if (s.state === "landed") return "error";
        await s.land();
        return "ok";
      case "emergency":
        // motors stop at once: the drone falls
        if (s.state !== "landed") s.crashInto("emergency");
        return "ok";
      case "stop":
        if (s.state === "landed") return "error";
        s.halt();
        return "ok";
      case "streamon":
      case "streamoff":
        return "ok";
      case "mon":
        this.mon = true;
        return "ok";
      case "moff":
        this.mon = false;
        return "ok";
      case "mdirection":
        return intsOk(1) && n[0] >= 0 && n[0] <= 2 ? "ok" : "error";
      case "up":
      case "down":
      case "left":
      case "right":
      case "forward":
      case "back": {
        if (!intsOk(1) || n[0] < 20 || n[0] > 500) return "error";
        if (s.state === "landed") return "error";
        const d = cm(n[0]);
        const v = { forward: [d, 0, 0], back: [-d, 0, 0], left: [0, d, 0], right: [0, -d, 0], up: [0, 0, d], down: [0, 0, -d] }[word];
        await s.move(...v);
        return "ok";
      }
      case "cw":
      case "ccw": {
        if (!intsOk(1) || n[0] < 1 || n[0] > 360) return "error";
        if (s.state === "landed") return "error";
        await s.turn((word === "cw" ? -1 : 1) * n[0] * RAD);
        return "ok";
      }
      case "speed":
        if (!intsOk(1) || n[0] < 10 || n[0] > 100) return "error";
        this.speedCm = n[0];
        s.setSpeed(cm(n[0]));
        return "ok";
      case "go":
        return this.go(args, n);
      case "flip":
      case "curve":
      case "rc":
      case "jump":
        this.lab.log({ kind: "warn", key: "log_tello_not_in_lab", vars: { cmd: word } });
        return "error";
      // read commands
      case "battery?":
        return String(Math.round(s.battery));
      case "speed?":
        return this.speedCm.toFixed(1);
      case "time?":
        return `${this.flightStart == null ? 0 : Math.round(this.lab.now() - this.flightStart)}s`;
      case "height?":
        return `${Math.round(s.p[2] * 10)}dm`;
      case "tof?":
        return `${Math.max(100, Math.round(s.p[2] * 1000))}mm`;
      case "temp?":
        return "62~65C";
      case "baro?":
        return (s.p[2] * 100 + 21.5).toFixed(2);
      case "attitude?":
        return `pitch:${Math.round(s.tilt[0] * 57)};roll:${Math.round(s.tilt[1] * 57)};yaw:${Math.round(-((s.yaw / RAD) % 360))};`;
      case "acceleration?":
        return "agx:-2.00;agy:1.00;agz:-1000.00;";
      case "wifi?":
        return "90";
      case "sdk?":
        return "30";
      case "sn?":
        return "0TQZLAB0001";
      case "mid?": {
        const p = this.padBelow();
        return p ? p.id.slice(1) : "-1";
      }
      default:
        return `unknown command: ${word}`;
    }
  }

  // go x y z speed [mid]: fly straight to a point. Without a pad id the point is from the drone, in its own
  // frame (x forward, y left, z up). With a pad id (mon on) the point is from that pad's centre, z above it.
  async go(args, n) {
    const s = this.sim;
    if (s.state === "landed") return "error";
    const withPad = args.length === 5;
    if (!(args.length === 4 || withPad) || !args.slice(0, 4).every(isInt)) return "error";
    const [x, y, z, speed] = n;
    if (speed < 10 || speed > 100) return "error";
    if ([x, y].some((v) => v < -500 || v > 500) || z < -500 || z > 500) return "error";
    const old = s.speed;
    s.setSpeed(cm(speed));
    try {
      if (withPad) {
        const id = args[4].toLowerCase();
        if (!/^m\d+$/.test(id)) return "error";
        const seen = this.padBelow();
        if (!seen || seen.id !== id) return "error No valid marker";
        if (z < 30) return "error"; // too close to the pad
        const h = s.world.home || [0, 0];
        await s.flyTo(seen.p[0] - h[0] + cm(x), seen.p[1] - h[1] + cm(y), cm(z));
      } else {
        if (Math.abs(x) <= 20 && Math.abs(y) <= 20 && Math.abs(z) <= 20) return "error";
        await s.move(cm(x), cm(y), cm(z));
      }
    } finally {
      s.speed = old;
    }
    return "ok";
  }
}

/** A ready Python script that flies the same program on a real Tello (run on a laptop on the Tello's Wi-Fi). */
export function telloScript(code) {
  return `# Fly this program on a real DJI Tello.
# 1. Turn the Tello on and connect this laptop to its Wi-Fi (TELLO-xxxxxx).
# 2. Put the Tello on the floor in an open space, away from people.
# 3. Run: python tello_flight.py
# If something goes wrong, press Ctrl+C: the program sends "land".
# Made in the Ignite Lab drone lab. send() is the same as in the lab.

import socket

TELLO = ("192.168.10.1", 8889)
sock = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
sock.bind(("", 8889))
sock.settimeout(30)

def send(command):
    sock.sendto(command.encode(), TELLO)
    try:
        reply, _ = sock.recvfrom(1024)
        return reply.decode(errors="ignore").strip()
    except socket.timeout:
        return "timeout"

try:
    # ---------------- your program from the lab ----------------
${code.replace(/\r\n?/g, "\n").split("\n").map((l) => "    " + l).join("\n")}
    # ------------------------------------------------------------
except KeyboardInterrupt:
    print("stopped: landing")
    send("land")
finally:
    sock.close()
`;
}
