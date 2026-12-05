// A small robot language in the spirit of real pendant languages (RAPID,
// KRL, URScript), kept readable for students. One command per line:
//
//   SPEED 50                 speed override, percent
//   PAYLOAD 0.12             tell the controller the load in the gripper (kg)
//   HOME / READY             joint move to the home / ready pose
//   MOVEJ [j1, j2, ...]      joint move, degrees
//   MOVEJ p                  joint move to a point (solved with IK)
//   MOVEL p                  straight-line move to a point
//   p = [x, y, z]            point in mm, tool pointing down
//   p = [x, y, z, yaw]       ... turned by yaw degrees
//   p = [x, y, z, rx, ry, rz] full orientation, roll/pitch/yaw degrees
//   p = FIND red             camera: where the red part is (centre, and turn)
//   p = HERE                 the tool's current pose
//   MOVEL p + [0, 0, 80]     offset a point by mm
//   OPEN / CLOSE             gripper
//   WAIT 0.5                 seconds
//   REPEAT 3 ... END         loop
//   PRINT "text" or PRINT p
//   # comment
import { downR, rpyToR, forward, ik, rToRpy } from "./kinematics.js";
import { RAD, DEG } from "./specs.js";

export class ProgramError extends Error {
  constructor(line, message) {
    super(message);
    this.line = line;
  }
}

const NUM = /^-?\d+(\.\d+)?$/;

function tokenizeVector(s, line) {
  const inner = s.trim().replace(/^\[/, "").replace(/\]$/, "");
  const parts = inner.split(",").map((x) => x.trim()).filter(Boolean);
  if (!parts.every((x) => NUM.test(x))) throw new ProgramError(line, `"${s}" should be numbers in brackets, like [300, 0, 150]`);
  return parts.map(Number);
}

/** Parse source into a list of instructions (with REPEAT blocks nested). */
export function parse(src) {
  const lines = src.replace(/\r/g, "").split("\n");
  const root = { body: [] };
  const stack = [root];
  lines.forEach((raw, idx) => {
    const line = idx + 1;
    const text = raw.replace(/#.*$/, "").trim();
    if (!text) return;
    const [head, ...rest] = text.split(/\s+/);
    const cmd = head.toUpperCase();
    const arg = text.slice(head.length).trim();
    const cur = stack[stack.length - 1].body;
    const assign = text.match(/^([a-zA-Z_]\w*)\s*=\s*(.+)$/);
    if (assign && !["SPEED", "PAYLOAD", "WAIT"].includes(cmd)) {
      cur.push({ op: "SET", name: assign[1], expr: parseExpr(assign[2], line), line });
      return;
    }
    switch (cmd) {
      case "SPEED": {
        const v = Number(arg);
        if (!(v > 0 && v <= 100)) throw new ProgramError(line, "SPEED needs a percent from 1 to 100");
        cur.push({ op: "SPEED", value: v / 100, line });
        break;
      }
      case "PAYLOAD": {
        const v = Number(arg);
        if (!(v >= 0 && v < 100)) throw new ProgramError(line, "PAYLOAD needs a mass in kg, like PAYLOAD 0.2");
        cur.push({ op: "PAYLOAD", value: v, line });
        break;
      }
      case "WAIT": {
        const v = Number(arg);
        if (!(v >= 0 && v <= 60)) throw new ProgramError(line, "WAIT needs seconds, like WAIT 0.5");
        cur.push({ op: "WAIT", value: v, line });
        break;
      }
      case "HOME":
      case "READY":
      case "OPEN":
      case "CLOSE":
        if (rest.length) throw new ProgramError(line, `${cmd} takes nothing after it`);
        cur.push({ op: cmd, line });
        break;
      case "MOVEJ":
      case "MOVEL":
        if (!arg) throw new ProgramError(line, `${cmd} needs a target, like ${cmd} p or ${cmd} [300, 0, 150]`);
        if (cmd === "MOVEJ" && /^\[/.test(arg) && !/\]\s*\+/.test(arg)) {
          // MOVEJ [..] is joint angles
          cur.push({ op: "MOVEJ_Q", q: tokenizeVector(arg, line), line });
        } else {
          cur.push({ op: cmd, expr: parseExpr(arg, line), line });
        }
        break;
      case "PRINT":
        cur.push({ op: "PRINT", text: arg.startsWith('"') ? arg.replace(/^"|"$/g, "") : null, expr: arg.startsWith('"') ? null : parseExpr(arg, line), line });
        break;
      case "REPEAT": {
        const n = Number(arg);
        if (!(Number.isInteger(n) && n > 0 && n <= 100)) throw new ProgramError(line, "REPEAT needs a whole number from 1 to 100");
        const block = { op: "REPEAT", times: n, body: [], line };
        cur.push(block);
        stack.push(block);
        break;
      }
      case "END":
        if (stack.length === 1) throw new ProgramError(line, "END without REPEAT");
        stack.pop();
        break;
      default:
        throw new ProgramError(line, `Unknown command "${head}". Try MOVEJ, MOVEL, OPEN, CLOSE, WAIT, SPEED, FIND.`);
    }
  });
  if (stack.length > 1) throw new ProgramError(stack[stack.length - 1].line, "REPEAT without END");
  return root.body;
}

function parseExpr(s, line) {
  s = s.trim();
  const plus = s.match(/^(.+?)\s*\+\s*(\[.+\])$/);
  if (plus) return { kind: "offset", base: parseExpr(plus[1], line), d: tokenizeVector(plus[2], line) };
  if (/^\[/.test(s)) {
    const v = tokenizeVector(s, line);
    if (![3, 4, 6].includes(v.length)) throw new ProgramError(line, "A point is [x, y, z], [x, y, z, yaw] or [x, y, z, rx, ry, rz] in mm and degrees");
    return { kind: "point", v };
  }
  const find = s.match(/^FIND\s+(\w+)$/i);
  if (find) return { kind: "find", what: find[1].toLowerCase() };
  if (/^HERE$/i.test(s)) return { kind: "here" };
  if (/^[a-zA-Z_]\w*$/.test(s)) return { kind: "var", name: s };
  throw new ProgramError(line, `Can't read "${s}" as a point`);
}

/** A pose value: { p: [m], R } */
function pointToPose(v) {
  const p = [v[0] / 1000, v[1] / 1000, v[2] / 1000];
  if (v.length === 3) return { p, R: downR(0) };
  if (v.length === 4) return { p, R: downR(v[3] * RAD) };
  return { p, R: rpyToR(v[3] * RAD, v[4] * RAD, v[5] * RAD) };
}

export function formatPose(pose) {
  const r = rToRpy(pose.R);
  const mm = pose.p.map((x) => Math.round(x * 1000));
  return `[${mm.join(", ")}, ${[r.roll, r.pitch, r.yaw].map((a) => Math.round(a * DEG)).join(", ")}]`;
}

/**
 * Runs a parsed program as a generator. Each yield is a condition the lab
 * loop checks every frame: { wait: seconds } or { until: () => bool }.
 * ctx: { robot, world, spec, vars, print(text), points }
 */
export function* execute(program, ctx) {
  const { robot, world, spec } = ctx;
  const vars = { ...(ctx.points || {}) };
  const evalExpr = (e, line) => {
    switch (e.kind) {
      case "point": return pointToPose(e.v);
      case "var":
        if (!(e.name in vars)) throw new ProgramError(line, `"${e.name}" has no value yet. Set it first, like ${e.name} = FIND red`);
        return vars[e.name];
      case "here": {
        const t = forward(spec, robot.q).tool;
        return { p: t.p.slice(), R: t.R.slice() };
      }
      case "find": {
        const f = world.locate(e.what);
        if (!f) throw new ProgramError(line, `The camera can't see "${e.what}". Parts: ${world.parts.map((p) => p.id).join(", ")}`);
        return { p: f.p, R: downR(f.yaw) };
      }
      case "offset": {
        const b = evalExpr(e.base, line);
        return { p: b.p.map((x, k) => x + (e.d[k] || 0) / 1000), R: b.R };
      }
      default: throw new ProgramError(line, "Bad point");
    }
  };
  const moveDone = () => robot.settled || !!robot.fault || robot.estop;
  function* run(list) {
    for (const ins of list) {
      ctx.setLine(ins.line);
      if (robot.fault) throw new ProgramError(ins.line, robot.fault.message);
      if (robot.estop) throw new ProgramError(ins.line, "Emergency stop");
      switch (ins.op) {
        case "SPEED": robot.speed = ins.value; break;
        case "PAYLOAD": robot.payloadSetting = ins.value; break;
        case "WAIT": yield { wait: ins.value }; break;
        case "HOME":
        case "READY": {
          const q = (ins.op === "HOME" ? spec.homeDeg : spec.readyDeg).map((d) => d * RAD);
          const r = robot.moveJ(q, { label: ins.op });
          if (r.error) throw new ProgramError(ins.line, r.error);
          yield { until: moveDone };
          break;
        }
        case "MOVEJ_Q": {
          if (ins.q.length !== spec.dh.length) {
            throw new ProgramError(
              ins.line,
              `MOVEJ [...] means joint angles, and this arm has ${spec.dh.length} joints. To move to a point, name it first: p = [${ins.q.join(", ")}] then MOVEJ p`
            );
          }
          const r = robot.moveJ(ins.q.map((d) => d * RAD), { label: "MOVEJ" });
          if (r.error) throw new ProgramError(ins.line, r.error);
          yield { until: moveDone };
          break;
        }
        case "MOVEJ": {
          const pose = evalExpr(ins.expr, ins.line);
          const sol = ik(spec, pose, robot.queueEnd());
          if (!sol) throw new ProgramError(ins.line, `Can't reach ${formatPose(pose)}: out of reach or past a joint limit`);
          const r = robot.moveJ(sol.q, { label: "MOVEJ" });
          if (r.error) throw new ProgramError(ins.line, r.error);
          yield { until: moveDone };
          break;
        }
        case "MOVEL": {
          const pose = evalExpr(ins.expr, ins.line);
          const r = robot.moveL(pose, { label: "MOVEL" });
          if (r.error) throw new ProgramError(ins.line, r.error);
          yield { until: moveDone };
          break;
        }
        case "OPEN":
        case "CLOSE":
          world.setGripper(ins.op === "OPEN");
          // wait for the jaws to stop
          yield { wait: 0.05 };
          yield { until: () => Math.abs(world.grip.width - world.grip.cmd) < 0.0005 || !!world.grip.contact };
          yield { wait: 0.1 };
          break;
        case "SET": vars[ins.name] = evalExpr(ins.expr, ins.line); break;
        case "PRINT": ctx.print(ins.text != null ? ins.text : formatPose(evalExpr(ins.expr, ins.line))); break;
        case "REPEAT":
          for (let k = 0; k < ins.times; k++) yield* run(ins.body);
          break;
        default: break;
      }
      if (robot.fault) throw new ProgramError(ins.line, robot.fault.message);
    }
  }
  yield* run(program);
}

export const SAMPLE_PROGRAMS = {
  pick: (spec) => {
    const up = spec.kind === "servo" ? 40 : 80;
    return `# Pick the red part and drop it in the tray
SPEED 60
READY
OPEN
p = FIND red          # camera finds the part
MOVEJ p + [0, 0, ${up}]    # above it (fast joint move)
MOVEL p               # straight down
CLOSE
MOVEL p + [0, 0, ${up}]    # straight up
t = ${spec.kind === "servo" ? "[30, -170, 50]" : "[50, -420, 150]"}   # above the tray
MOVEJ t
OPEN
READY
`;
  },
  square: (spec) => {
    const s = spec.kind === "servo" ? 40 : 120;
    const x = spec.kind === "servo" ? 120 : 300, z = spec.kind === "servo" ? 60 : 150;
    return `# Draw a square with straight-line moves
SPEED 40
a = [${x}, ${-s / 2}, ${z}]
MOVEJ a
REPEAT 2
  MOVEL a + [${s}, 0, 0]
  MOVEL a + [${s}, ${s}, 0]
  MOVEL a + [0, ${s}, 0]
  MOVEL a
END
READY
`;
  },
  stack: (spec) => {
    const up = spec.kind === "servo" ? 40 : 80;
    const h = spec.kind === "servo" ? 22 : 45;
    const pad = spec.kind === "servo" ? "[90, 110" : "[300, 420";
    return `# Stack red, blue and green on the purple pad
SPEED 60
READY
OPEN
pad = ${pad}, ${h / 2}]
p = FIND red
MOVEJ p + [0, 0, ${up}]
MOVEL p
CLOSE
MOVEL p + [0, 0, ${up}]
MOVEJ pad + [0, 0, ${up}]
MOVEL pad + [0, 0, 2]
OPEN
MOVEL pad + [0, 0, ${up}]
# your turn: blue goes on top, ${h} mm higher, then green${spec.kind === "servo" ? "\n# this arm can't reach far up out here: lift only as high as you need" : ""}
READY
`;
  },
};
