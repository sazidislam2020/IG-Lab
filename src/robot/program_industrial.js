// Industrial mode: a small part of ABB RAPID, the language most robot cells are taught in.
// Same robot, same moves as the Kids language (program.js); only the language is real.
//
//   MODULE Main                         optional wrapper
//   CONST robtarget p10 := [[x,y,z],[q1,q2,q3,q4],[0,0,0,0],[9E9,9E9,9E9,9E9,9E9,9E9]];
//   CONST jointtarget j1 := [[j1,j2,j3,j4,j5,j6],[9E9,9E9,9E9,9E9,9E9,9E9]];
//   PERS wobjdata wobjTable := [FALSE,TRUE,"",[[x,y,z],[q1,q2,q3,q4]],[[0,0,0],[1,0,0,0]]];
//   PERS tooldata tGripper := [TRUE,[[0,0,110],[1,0,0,0]],[0.2,[0,0,50],[1,0,0,0],0,0,0]];
//   VAR num n := 0;
//   PROC main() ... ENDPROC             the program starts at main
//   MoveJ p10, v500, z10, tool0 \WObj:=wobjTable;
//   MoveL Offs(p10, 0, 0, 50), v100, fine, tool0;
//   MoveAbsJ j1, v500, fine, tool0;
//   SetDO doGrip, 1;   WaitDI diGripped, 1;   WaitTime 0.5;
//   TPWrite "text" \Num:=n;   TPWrite "here" \Pos:=CRobT();
//   n := n + 1;   pick;   Stop;   RETURN;
//   FOR i FROM 1 TO 3 DO ... ENDFOR     IF ... THEN ... ELSEIF ... ELSE ... ENDIF     WHILE ... DO ... ENDWHILE
//   ! comment
//
// Positions are mm, quaternions are [q1, q2, q3, q4] = [w, x, y, z] as on an ABB pendant.
// Errors carry an i18n key (robot.e_*) so the console can show them in English or Bangla.
import { forward, ik, mul } from "./kinematics.js";
import { RAD } from "./specs.js";

export class ProgramError extends Error {
  constructor(line, key, vars = {}, english = key) {
    super(english);
    this.line = line;
    this.key = key;
    this.vars = vars;
  }
}
const fail = (line, key, vars, english) => { throw new ProgramError(line, key, vars, english); };

// Speeds (mm/s) and zones (mm) that exist on a real ABB controller.
export const SPEEDS = [5, 10, 20, 30, 40, 50, 60, 80, 100, 150, 200, 300, 400, 500, 600, 800, 1000, 1500, 2000, 2500, 3000, 4000, 5000, 6000, 7000];
export const ZONES = [0, 1, 5, 10, 15, 20, 30, 40, 50, 60, 80, 100, 150, 200];
export const OUTPUTS = ["doGrip"];
export const INPUTS = ["diGripped", "diTray"];
const TYPES = ["robtarget", "jointtarget", "wobjdata", "tooldata", "num", "bool", "string"];
const BUILTIN_TOOLS = ["tool0", "tGripper"];

// ---------------------------------------------------------------- quaternions
export function quatToR([w, x, y, z]) {
  const n = Math.hypot(w, x, y, z) || 1;
  w /= n; x /= n; y /= n; z /= n;
  return [
    1 - 2 * (y * y + z * z), 2 * (x * y - w * z), 2 * (x * z + w * y),
    2 * (x * y + w * z), 1 - 2 * (x * x + z * z), 2 * (y * z - w * x),
    2 * (x * z - w * y), 2 * (y * z + w * x), 1 - 2 * (x * x + y * y),
  ];
}

export function rToQuat(R) {
  const [m00, m01, m02, m10, m11, m12, m20, m21, m22] = R;
  const tr = m00 + m11 + m22;
  let w, x, y, z;
  if (tr > 0) {
    const s = Math.sqrt(tr + 1) * 2;
    w = 0.25 * s; x = (m21 - m12) / s; y = (m02 - m20) / s; z = (m10 - m01) / s;
  } else if (m00 > m11 && m00 > m22) {
    const s = Math.sqrt(1 + m00 - m11 - m22) * 2;
    w = (m21 - m12) / s; x = 0.25 * s; y = (m01 + m10) / s; z = (m02 + m20) / s;
  } else if (m11 > m22) {
    const s = Math.sqrt(1 + m11 - m00 - m22) * 2;
    w = (m02 - m20) / s; x = (m01 + m10) / s; y = 0.25 * s; z = (m12 + m21) / s;
  } else {
    const s = Math.sqrt(1 + m22 - m00 - m11) * 2;
    w = (m10 - m01) / s; x = (m02 + m20) / s; y = (m12 + m21) / s; z = 0.25 * s;
  }
  // q and -q are the same turn: make the biggest part positive, so tool-down always prints as [0,1,0,0]
  const q = [w, x, y, z];
  const big = q.reduce((m, v) => (Math.abs(v) > Math.abs(m) + 1e-9 ? v : m), 0);
  return big < 0 ? q.map((v) => -v) : q;
}

/** Inverse of a frame { R, p }. */
export function invFrame({ R, p }) {
  const Rt = [R[0], R[3], R[6], R[1], R[4], R[7], R[2], R[5], R[8]];
  return { R: Rt, p: [-(Rt[0] * p[0] + Rt[1] * p[1] + Rt[2] * p[2]), -(Rt[3] * p[0] + Rt[4] * p[1] + Rt[5] * p[2]), -(Rt[6] * p[0] + Rt[7] * p[1] + Rt[8] * p[2])] };
}

const r1 = (v) => Math.round(v * 10) / 10;
const r5 = (v) => { const x = Math.round(v * 1e5) / 1e5; return Object.is(x, -0) ? 0 : x; };

/** A pose (metres, in some frame) as RAPID robtarget text. */
export function robtargetText(pose) {
  const mm = pose.p.map((v) => r1(v * 1000));
  const q = rToQuat(pose.R).map(r5);
  return `[[${mm.join(",")}],[${q.join(",")}],[0,0,0,0],[9E9,9E9,9E9,9E9,9E9,9E9]]`;
}

// ---------------------------------------------------------------- tokens
const KEYWORDS = new Set(["MODULE", "ENDMODULE", "PROC", "ENDPROC", "FOR", "FROM", "TO", "STEP", "DO", "ENDFOR", "IF", "THEN", "ELSEIF", "ELSE", "ENDIF", "WHILE", "ENDWHILE", "CONST", "PERS", "VAR", "AND", "OR", "NOT", "TRUE", "FALSE", "RETURN", "DIV", "MOD"]);

function tokenize(text, line) {
  const out = [];
  let i = 0;
  while (i < text.length) {
    const c = text[i];
    if (/\s/.test(c)) { i++; continue; }
    if (c === "!") break; // comment to the end of the line
    if (c === '"') {
      const j = text.indexOf('"', i + 1);
      if (j < 0) fail(line, "e_string", {}, 'A text needs a closing "');
      out.push({ t: "str", v: text.slice(i + 1, j) });
      i = j + 1;
      continue;
    }
    const num = text.slice(i).match(/^(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?/);
    if (num) { out.push({ t: "num", v: Number(num[0]) }); i += num[0].length; continue; }
    const id = text.slice(i).match(/^[A-Za-z_]\w*/);
    if (id) {
      const up = id[0].toUpperCase();
      out.push(KEYWORDS.has(up) ? { t: "kw", v: up } : { t: "id", v: id[0] });
      i += id[0].length;
      continue;
    }
    const two = text.slice(i, i + 2);
    if ([":=", "<>", "<=", ">="].includes(two)) { out.push({ t: "op", v: two }); i += 2; continue; }
    if ("[](),;+-*/<>=\\".includes(c)) { out.push({ t: "op", v: c }); i++; continue; }
    fail(line, "e_char", { c }, `"${c}" can't be used here`);
  }
  return out;
}

// ---------------------------------------------------------------- expressions
// node kinds: num, str, bool, list, name, call, unary, bin
function parseExpr(ts, line) {
  let k = 0;
  const peek = () => ts[k];
  const isOp = (v) => ts[k] && ts[k].t === "op" && ts[k].v === v;
  const isKw = (v) => ts[k] && ts[k].t === "kw" && ts[k].v === v;
  const expect = (v) => { if (!isOp(v)) fail(line, "e_expect", { what: v }, `Expected "${v}"`); k++; };

  function primary() {
    const tk = peek();
    if (!tk) fail(line, "e_missing_value", {}, "A value is missing");
    if (tk.t === "num") { k++; return { k: "num", v: tk.v }; }
    if (tk.t === "str") { k++; return { k: "str", v: tk.v }; }
    if (tk.t === "kw" && (tk.v === "TRUE" || tk.v === "FALSE")) { k++; return { k: "bool", v: tk.v === "TRUE" }; }
    if (isOp("(")) { k++; const e = or(); expect(")"); return e; }
    if (isOp("[")) {
      k++;
      const items = [];
      if (!isOp("]")) {
        items.push(or());
        while (isOp(",")) { k++; items.push(or()); }
      }
      expect("]");
      return { k: "list", items };
    }
    if (tk.t === "id") {
      k++;
      if (isOp("(")) {
        k++;
        const args = [];
        if (!isOp(")")) {
          args.push(or());
          while (isOp(",")) { k++; args.push(or()); }
        }
        expect(")");
        return { k: "call", name: tk.v, args };
      }
      return { k: "name", v: tk.v };
    }
    fail(line, "e_unexpected", { what: tk.v }, `"${tk.v}" doesn't belong here`);
  }
  function unary() {
    if (isOp("-")) { k++; return { k: "unary", op: "-", e: unary() }; }
    if (isOp("+")) { k++; return unary(); }
    if (isKw("NOT")) { k++; return { k: "unary", op: "NOT", e: unary() }; }
    return primary();
  }
  function mulE() {
    let e = unary();
    while (isOp("*") || isOp("/") || isKw("DIV") || isKw("MOD")) { const op = ts[k].v; k++; e = { k: "bin", op, a: e, b: unary() }; }
    return e;
  }
  function addE() {
    let e = mulE();
    while (isOp("+") || isOp("-")) { const op = ts[k].v; k++; e = { k: "bin", op, a: e, b: mulE() }; }
    return e;
  }
  function cmp() {
    let e = addE();
    while (["=", "<>", "<", ">", "<=", ">="].some(isOp)) { const op = ts[k].v; k++; e = { k: "bin", op, a: e, b: addE() }; }
    return e;
  }
  function and() {
    let e = cmp();
    while (isKw("AND")) { k++; e = { k: "bin", op: "AND", a: e, b: cmp() }; }
    return e;
  }
  function or() {
    let e = and();
    while (isKw("OR")) { k++; e = { k: "bin", op: "OR", a: e, b: and() }; }
    return e;
  }
  const e = or();
  return { e, rest: ts.slice(k) };
}

function exprAll(ts, line) {
  const { e, rest } = parseExpr(ts, line);
  if (rest.length) fail(line, "e_unexpected", { what: rest[0].v }, `"${rest[0].v}" doesn't belong here`);
  return e;
}

/** Split tokens at top-level commas. */
function splitArgs(ts) {
  const parts = [[]];
  let depth = 0;
  for (const tk of ts) {
    if (tk.t === "op" && (tk.v === "[" || tk.v === "(")) depth++;
    if (tk.t === "op" && (tk.v === "]" || tk.v === ")")) depth--;
    if (tk.t === "op" && tk.v === "," && depth === 0) parts.push([]);
    else parts[parts.length - 1].push(tk);
  }
  return parts;
}

// ---------------------------------------------------------------- statements
/**
 * Parse a program into { procs: {name: {body, line}}, decls: [...], line of main }.
 * decls: { kind: CONST|PERS|VAR, type, name, expr, line, text }.
 */
export function parse(src) {
  const lines = src.replace(/\r/g, "").split("\n");
  const decls = [];
  const procs = {};
  let module = null;
  let proc = null; // { name, body, line }
  const stack = []; // open blocks inside a proc

  const cur = () => (stack.length ? stack[stack.length - 1].target : proc.body);

  lines.forEach((raw, idx) => {
    const line = idx + 1;
    let ts = tokenize(raw, line);
    if (!ts.length) return;
    const first = ts[0];
    const kw = first.t === "kw" ? first.v : null;
    const needSemi = () => {
      const last = ts[ts.length - 1];
      if (!(last.t === "op" && last.v === ";")) fail(line, "e_semicolon", {}, "Each instruction ends with ;");
      ts = ts.slice(0, -1);
    };
    const noSemi = () => { if (ts.some((t) => t.t === "op" && t.v === ";")) fail(line, "e_no_semicolon", { kw }, `${kw} lines don't end with ;`); };

    if (kw === "MODULE") {
      noSemi();
      if (module || proc) fail(line, "e_module_twice", {}, "Only one MODULE, around everything");
      module = { line, name: ts[1]?.v };
      return;
    }
    if (kw === "ENDMODULE") {
      if (!module) fail(line, "e_endmodule", {}, "ENDMODULE without MODULE");
      if (proc) fail(line, "e_open_proc", { name: proc.name }, `PROC ${proc.name} has no ENDPROC`);
      module.closed = true;
      return;
    }
    if (kw === "CONST" || kw === "PERS" || kw === "VAR") {
      if (stack.length) fail(line, "e_decl_in_block", {}, "Declare data before the instructions, not inside FOR, IF or WHILE");
      needSemi();
      const type = ts[1]?.v;
      if (!TYPES.includes(type)) fail(line, "e_type", { type: type || "", types: TYPES.join(", ") }, `Unknown data type "${type}". Use one of: ${TYPES.join(", ")}`);
      const name = ts[2];
      if (!name || name.t !== "id") fail(line, "e_decl_name", {}, "The data needs a name, like p10");
      let expr = null;
      if (ts.length > 3) {
        if (!(ts[3].t === "op" && ts[3].v === ":=")) fail(line, "e_expect", { what: ":=" }, 'Expected ":="');
        expr = exprAll(ts.slice(4), line);
      } else if (kw === "CONST") fail(line, "e_const_value", { name: name.v }, `CONST ${name.v} needs a value: := ...`);
      const d = { kind: kw, type, name: name.v, expr, line, local: !!proc };
      if (proc) proc.locals.push(d);
      else decls.push(d);
      return;
    }
    if (kw === "PROC") {
      noSemi();
      if (proc) fail(line, "e_open_proc", { name: proc.name }, `PROC ${proc.name} has no ENDPROC`);
      const name = ts[1];
      if (!name || name.t !== "id") fail(line, "e_proc_name", {}, "PROC needs a name, like PROC main()");
      if (!(ts[2]?.v === "(" && ts[3]?.v === ")" && ts.length === 4)) fail(line, "e_proc_parens", { name: name.v }, `Write PROC ${name.v}() with empty brackets`);
      if (procs[name.v]) fail(line, "e_proc_twice", { name: name.v }, `There are two PROCs called ${name.v}`);
      proc = { name: name.v, body: [], line, locals: [] };
      return;
    }
    if (kw === "ENDPROC") {
      noSemi();
      if (!proc) fail(line, "e_endproc", {}, "ENDPROC without PROC");
      if (stack.length) fail(line, "e_open_block", { what: stack[stack.length - 1].kind, at: stack[stack.length - 1].line }, `The ${stack[stack.length - 1].kind} on line ${stack[stack.length - 1].line} isn't closed`);
      procs[proc.name] = proc;
      proc = null;
      return;
    }
    if (!proc) fail(line, "e_outside_proc", {}, "Instructions go inside a PROC, like PROC main() ... ENDPROC");

    if (kw === "FOR") {
      noSemi();
      // FOR i FROM a TO b [STEP s] DO
      const v = ts[1];
      if (!v || v.t !== "id" || ts[2]?.v !== "FROM") fail(line, "e_for", {}, "Write FOR i FROM 1 TO 3 DO");
      const rest = ts.slice(3);
      const toAt = rest.findIndex((t) => t.t === "kw" && t.v === "TO");
      const doAt = rest.findIndex((t) => t.t === "kw" && t.v === "DO");
      if (toAt < 0 || doAt < 0 || doAt !== rest.length - 1) fail(line, "e_for", {}, "Write FOR i FROM 1 TO 3 DO");
      const stepAt = rest.findIndex((t) => t.t === "kw" && t.v === "STEP");
      const from = exprAll(rest.slice(0, toAt), line);
      const to = exprAll(rest.slice(toAt + 1, stepAt > 0 ? stepAt : doAt), line);
      const step = stepAt > 0 ? exprAll(rest.slice(stepAt + 1, doAt), line) : { k: "num", v: 1 };
      const node = { op: "FOR", v: v.v, from, to, step, body: [], line };
      cur().push(node);
      stack.push({ kind: "FOR", line, node, target: node.body });
      return;
    }
    if (kw === "ENDFOR") {
      noSemi();
      if (stack[stack.length - 1]?.kind !== "FOR") fail(line, "e_end_mismatch", { end: "ENDFOR", open: stack[stack.length - 1]?.kind || "FOR" }, "ENDFOR doesn't match");
      stack.pop();
      return;
    }
    if (kw === "WHILE") {
      noSemi();
      const last = ts[ts.length - 1];
      if (!(last.t === "kw" && last.v === "DO")) fail(line, "e_while", {}, "Write WHILE condition DO");
      const node = { op: "WHILE", cond: exprAll(ts.slice(1, -1), line), body: [], line };
      cur().push(node);
      stack.push({ kind: "WHILE", line, node, target: node.body });
      return;
    }
    if (kw === "ENDWHILE") {
      noSemi();
      if (stack[stack.length - 1]?.kind !== "WHILE") fail(line, "e_end_mismatch", { end: "ENDWHILE", open: stack[stack.length - 1]?.kind || "WHILE" }, "ENDWHILE doesn't match");
      stack.pop();
      return;
    }
    if (kw === "IF") {
      const last = ts[ts.length - 1];
      if (!(last.t === "kw" && last.v === "THEN")) fail(line, "e_if", {}, "Write IF condition THEN");
      noSemi();
      const node = { op: "IF", branches: [{ cond: exprAll(ts.slice(1, -1), line), body: [] }], line };
      cur().push(node);
      stack.push({ kind: "IF", line, node, target: node.branches[0].body });
      return;
    }
    if (kw === "ELSEIF" || kw === "ELSE") {
      noSemi();
      const top = stack[stack.length - 1];
      if (top?.kind !== "IF" || top.hasElse) fail(line, "e_else", { kw }, `${kw} must be inside IF ... ENDIF`);
      let cond = null;
      if (kw === "ELSEIF") {
        const last = ts[ts.length - 1];
        if (!(last.t === "kw" && last.v === "THEN")) fail(line, "e_if", {}, "Write ELSEIF condition THEN");
        cond = exprAll(ts.slice(1, -1), line);
      } else {
        if (ts.length !== 1) fail(line, "e_unexpected", { what: ts[1].v }, `"${ts[1].v}" doesn't belong here`);
        top.hasElse = true;
      }
      const br = { cond, body: [] };
      top.node.branches.push(br);
      top.target = br.body;
      return;
    }
    if (kw === "ENDIF") {
      noSemi();
      if (stack[stack.length - 1]?.kind !== "IF") fail(line, "e_end_mismatch", { end: "ENDIF", open: stack[stack.length - 1]?.kind || "IF" }, "ENDIF doesn't match");
      stack.pop();
      return;
    }
    if (kw === "RETURN") {
      needSemi();
      if (ts.length !== 1) fail(line, "e_unexpected", { what: ts[1].v }, `"${ts[1].v}" doesn't belong here`);
      cur().push({ op: "RETURN", line });
      return;
    }
    if (kw === "DO" || kw === "THEN" || kw === "TO" || kw === "FROM" || kw === "STEP") fail(line, "e_unexpected", { what: kw }, `"${kw}" doesn't belong here`);

    needSemi();
    if (first.t !== "id") fail(line, "e_unexpected", { what: first.v }, `"${first.v}" doesn't belong here`);
    // assignment: name := expr
    if (ts[1]?.t === "op" && ts[1].v === ":=") {
      cur().push({ op: "ASSIGN", name: first.v, expr: exprAll(ts.slice(2), line), line });
      return;
    }
    // procedure call: Name arg, arg \Switch:=value \Switch
    const body = ts.slice(1);
    const sw = {};
    let posTokens = body;
    const bs = body.findIndex((t) => t.t === "op" && t.v === "\\");
    if (bs >= 0) {
      posTokens = body.slice(0, bs);
      let rest = body.slice(bs);
      while (rest.length) {
        if (!(rest[0].v === "\\" && rest[1]?.t === "id")) fail(line, "e_switch", {}, "Write switches like \\WObj:=wobjTable");
        const name = rest[1].v;
        let j = 2;
        let depth = 0;
        let valueTokens = null;
        if (rest[2]?.v === ":=") {
          j = 3;
          while (j < rest.length && !(depth === 0 && rest[j].v === "\\")) {
            if (rest[j].v === "(" || rest[j].v === "[") depth++;
            if (rest[j].v === ")" || rest[j].v === "]") depth--;
            j++;
          }
          valueTokens = rest.slice(3, j);
        }
        sw[name] = valueTokens ? exprAll(valueTokens, line) : true;
        rest = rest.slice(j);
      }
      // a comma before the switch (MoveL p, v100, fine, tool0, \WObj:=w) is a common slip
      if (posTokens.length && posTokens[posTokens.length - 1].v === ",") fail(line, "e_switch_comma", {}, "No comma before a \\ switch: write tool0 \\WObj:=wobjTable");
    }
    const args = posTokens.length ? splitArgs(posTokens).map((p) => {
      if (!p.length) fail(line, "e_missing_value", {}, "A value is missing");
      return exprAll(p, line);
    }) : [];
    cur().push({ op: "CALL", name: first.v, args, sw, line });
  });

  if (stack.length) fail(stack[stack.length - 1].line, "e_open_block", { what: stack[stack.length - 1].kind, at: stack[stack.length - 1].line }, `The ${stack[stack.length - 1].kind} on line ${stack[stack.length - 1].line} isn't closed`);
  if (proc) fail(proc.line, "e_open_proc", { name: proc.name }, `PROC ${proc.name} has no ENDPROC`);
  if (module && !module.closed) fail(module.line, "e_open_module", {}, "MODULE has no ENDMODULE");
  if (!procs.main) fail(lines.length, "e_no_main", {}, "The program starts at PROC main(). Add one.");
  return { procs, decls };
}

// ---------------------------------------------------------------- values
function asNum(v, line, what) {
  if (typeof v !== "number" || !Number.isFinite(v)) fail(line, "e_need_number", { what }, `${what} must be a number`);
  return v;
}

function isNumList(v, n) {
  return Array.isArray(v) && v.length === n && v.every((x) => typeof x === "number" && Number.isFinite(x));
}

/** [[x,y,z],[q1..q4], ...] in mm -> pose in metres. */
function toPose(v, line, name) {
  if (v && v.type === "pose") return v;
  if (!Array.isArray(v) || v.length < 2 || !isNumList(v[0], 3) || !isNumList(v[1], 4)) {
    fail(line, "e_robtarget", { name }, `${name} isn't a robtarget: write [[x,y,z],[q1,q2,q3,q4]]`);
  }
  if (Math.hypot(...v[1]) < 1e-6) fail(line, "e_quat_zero", { name }, `The orientation of ${name} is all zeros`);
  return { type: "pose", p: v[0].map((x) => x / 1000), R: quatToR(v[1]) };
}

function toFrame(v, line, name) {
  // wobjdata [robhold, ufprog, ufmec, uframe, oframe]; uframe/oframe are [[x,y,z],[q]]
  if (v && v.type === "wobj") return v;
  if (!Array.isArray(v) || v.length !== 5) fail(line, "e_wobj", { name }, `${name} isn't a wobjdata: write [FALSE,TRUE,"",[[x,y,z],[q]],[[0,0,0],[1,0,0,0]]]`);
  const u = toPose(v[3], line, name), o = toPose(v[4], line, name);
  const f = mul(u, o);
  return { type: "wobj", R: f.R, p: f.p };
}

function toJoints(v, line, name, n) {
  if (v && v.type === "joints") return v;
  if (!Array.isArray(v) || !Array.isArray(v[0])) fail(line, "e_jointtarget", { name, n }, `${name} isn't a jointtarget: write [[j1,...],[9E9,...]]`);
  const q = v[0].slice(0, n);
  if (q.length < n || !q.every((x) => typeof x === "number" && Math.abs(x) < 1e8)) fail(line, "e_jointtarget", { name, n }, `${name} needs ${n} joint angles`);
  return { type: "joints", q };
}

function convert(type, v, line, name, spec) {
  switch (type) {
    case "num": return asNum(v, line, name);
    case "bool": if (typeof v !== "boolean") fail(line, "e_need_bool", { name }, `${name} must be TRUE or FALSE`); return v;
    case "string": if (typeof v !== "string") fail(line, "e_need_string", { name }, `${name} must be text in quotes`); return v;
    case "robtarget": return toPose(v, line, name);
    case "jointtarget": return toJoints(v, line, name, spec.dh.length);
    case "wobjdata": return toFrame(v, line, name);
    case "tooldata": return { type: "tool", raw: v };
    default: return v;
  }
}

export function speedOf(name) {
  if (name === "vmax") return 7000;
  const m = /^v(\d+)$/.exec(name);
  return m && SPEEDS.includes(Number(m[1])) ? Number(m[1]) : null;
}
export function zoneOf(name) {
  if (name === "fine") return -1;
  const m = /^z(\d+)$/.exec(name);
  return m && ZONES.includes(Number(m[1])) ? Number(m[1]) : null;
}

/** The robtargets and wobjdatas a program declares (for the Points list), or null if it doesn't parse. */
export function declaredData(src, spec) {
  let prog;
  try { prog = parse(src); } catch { return null; }
  const out = { points: [], wobjs: [] };
  const all = [...prog.decls, ...Object.values(prog.procs).flatMap((p) => p.locals)].sort((a, b) => a.line - b.line);
  for (const d of all) {
    if (!d.expr) continue;
    try {
      if (d.type === "robtarget") out.points.push({ name: d.name, line: d.line, pose: toPose(literal(d.expr), d.line, d.name) });
      if (d.type === "wobjdata") out.wobjs.push({ name: d.name, line: d.line, frame: toFrame(literal(d.expr), d.line, d.name) });
    } catch { /* a bad value: left out of the list, Run will report it */ }
  }
  void spec;
  return out;
}

/** Evaluate a constant expression (numbers, lists, text, minus signs) without a robot. */
function literal(e) {
  switch (e.k) {
    case "num": case "str": case "bool": return e.v;
    case "list": return e.items.map(literal);
    case "unary": if (e.op === "-") return -literal(e.e); break;
    case "name": if (/^9E9$/i.test(e.v)) return 9e9; break;
    default: break;
  }
  throw new Error("not constant");
}

// ---------------------------------------------------------------- running
/**
 * Runs a parsed program as a generator, like execute() in program.js. Each yield is a condition
 * the lab loop checks every frame: { wait: seconds } or { until: () => bool }.
 * ctx: { robot, world, spec, io: { get(name), set(name, v) }, print(text, key?, vars?), note(key, vars), setLine(n) }
 */
export function* execute(program, ctx) {
  const { robot, spec } = ctx;
  const globals = {};
  const wobjs = { wobj0: { type: "wobj", R: [1, 0, 0, 0, 1, 0, 0, 0, 1], p: [0, 0, 0] } };
  const tools = new Set(BUILTIN_TOOLS);
  const noted = new Set();
  const noteOnce = (key, vars) => { if (!noted.has(key)) { noted.add(key); ctx.note(key, vars); } };
  let busy = 0; // instructions run since the last wait: a loop that never waits would freeze the page

  const moveDone = () => robot.settled || !!robot.fault || robot.estop;

  function lookup(scope, name, line) {
    if (name in scope) return scope[name];
    if (name in globals) return globals[name].value;
    if (name in wobjs) return wobjs[name];
    if (OUTPUTS.includes(name) || INPUTS.includes(name)) return ctx.io.get(name);
    if (/^9E9$/i.test(name)) return 9e9;
    if (speedOf(name) != null) return { type: "speed", v: speedOf(name), name };
    if (zoneOf(name) != null) return { type: "zone", v: zoneOf(name), name };
    if (tools.has(name)) return { type: "tool", name };
    if (/^v\d+$/.test(name)) fail(line, "e_speed", { name, list: "v5, v10, v20, v50, v100, v200, v500, v1000, vmax" }, `${name} isn't a speed. Use one of v5, v10, v20, v50, v100, v200, v500, v1000, vmax`);
    if (/^z\d+$/.test(name)) fail(line, "e_zone", { name }, `${name} isn't a zone. Use fine, z0, z1, z5, z10, z20, z50 or z100`);
    fail(line, "e_unknown_name", { name }, `"${name}" has no value. Declare it first, like CONST robtarget ${name} := ...;`);
  }

  function evaluate(e, scope, line) {
    switch (e.k) {
      case "num": case "str": case "bool": return e.v;
      case "list": return e.items.map((x) => evaluate(x, scope, line));
      case "name": return lookup(scope, e.v, line);
      case "unary": {
        const v = evaluate(e.e, scope, line);
        if (e.op === "-") return -asNum(v, line, "-");
        if (typeof v !== "boolean") fail(line, "e_need_bool", { name: "NOT" }, "NOT needs TRUE or FALSE");
        return !v;
      }
      case "bin": {
        const a = evaluate(e.a, scope, line), b = evaluate(e.b, scope, line);
        if (e.op === "AND" || e.op === "OR") {
          if (typeof a !== "boolean" || typeof b !== "boolean") fail(line, "e_need_bool", { name: e.op }, `${e.op} needs TRUE or FALSE on both sides`);
          return e.op === "AND" ? a && b : a || b;
        }
        if (e.op === "=" || e.op === "<>") {
          const eq = a === b;
          return e.op === "=" ? eq : !eq;
        }
        asNum(a, line, e.op); asNum(b, line, e.op);
        switch (e.op) {
          case "+": return a + b;
          case "-": return a - b;
          case "*": return a * b;
          case "/": if (b === 0) fail(line, "e_div_zero", {}, "Division by zero"); return a / b;
          case "DIV": if (b === 0) fail(line, "e_div_zero", {}, "Division by zero"); return Math.trunc(a / b);
          case "MOD": if (b === 0) fail(line, "e_div_zero", {}, "Division by zero"); return a % b;
          case "<": return a < b;
          case ">": return a > b;
          case "<=": return a <= b;
          case ">=": return a >= b;
          default: break;
        }
        break;
      }
      case "call": {
        const args = e.args.map((x) => evaluate(x, scope, line));
        if (e.name === "Offs") {
          if (args.length !== 4) fail(line, "e_offs", {}, "Offs needs a point and three numbers: Offs(p10, 0, 0, 50)");
          const p = toPose(args[0], line, "Offs");
          const d = args.slice(1).map((x) => asNum(x, line, "Offs") / 1000);
          return { type: "pose", p: p.p.map((v, i) => v + d[i]), R: p.R };
        }
        if (e.name === "CRobT") {
          const t = forward(spec, robot.q).tool;
          return { type: "pose", p: t.p.slice(), R: t.R.slice() };
        }
        if (e.name === "Abs") return Math.abs(asNum(args[0], line, "Abs"));
        if (e.name === "Round") return Math.round(asNum(args[0], line, "Round"));
        fail(line, "e_unknown_func", { name: e.name }, `Unknown function ${e.name}(). The lab knows Offs, CRobT, Abs and Round`);
        break;
      }
      default: break;
    }
    fail(line, "e_unexpected", { what: "?" }, "Can't work this out");
  }

  // global data, in program order
  for (const d of program.decls) {
    const v = d.expr ? evaluate(d.expr, Object.create(null), d.line) : defaultOf(d.type);
    const c = convert(d.type, v, d.line, d.name, spec);
    if (d.type === "wobjdata") wobjs[d.name] = c;
    else if (d.type === "tooldata") tools.add(d.name);
    else globals[d.name] = { value: c, kind: d.kind, type: d.type };
  }
  function defaultOf(type) {
    return { num: 0, bool: false, string: "" }[type] ?? null;
  }

  function moveArgs(ins, scope, n) {
    if (ins.args.length !== n) {
      fail(ins.line, "e_move_args", { name: ins.name }, `${ins.name} needs: target, speed, zone, tool. Like ${ins.name} p10, v200, fine, tool0;`);
    }
    const [target, speed, zone, tool] = ins.args.map((a) => evaluate(a, scope, ins.line));
    if (!speed || speed.type !== "speed") fail(ins.line, "e_need_speed", {}, "The 2nd value is the speed, like v200 (mm/s)");
    if (!zone || zone.type !== "zone") fail(ins.line, "e_need_zone", {}, "The 3rd value is the zone: fine, or z10 to round the corner");
    if (!tool || tool.type !== "tool") fail(ins.line, "e_need_tool", {}, "The 4th value is the tool, like tool0");
    let wobj = wobjs.wobj0;
    if (ins.sw.WObj) {
      const w = evaluate(ins.sw.WObj, scope, ins.line);
      if (!w || w.type !== "wobj") fail(ins.line, "e_need_wobj", {}, "\\WObj:= needs a wobjdata, like \\WObj:=wobjTable");
      wobj = w;
    }
    for (const k of Object.keys(ins.sw)) if (k !== "WObj") fail(ins.line, "e_switch_unknown", { name: k }, `${ins.name} has no \\${k} switch in the lab`);
    if (zone.v > 0) noteOnce("note_zone", { zone: zone.name });
    // the override (Jog's speed) scales the programmed speed, as on a real pendant
    const frac = Math.min(1, speed.v / 1000 / spec.linear.vmax) * robot.speed;
    return { target, speed, zone, wobj, frac };
  }

  function* call(name, args, line) {
    const p = program.procs[name];
    if (!p) fail(line, "e_unknown_instr", { name }, `Unknown instruction "${name}"`);
    if (args.length) fail(line, "e_proc_args", { name }, `${name} takes no values in the lab`);
    const scope = Object.create(null);
    for (const d of p.locals) scope[d.name] = convert(d.type, d.expr ? evaluate(d.expr, scope, d.line) : defaultOf(d.type), d.line, d.name, spec);
    try {
      yield* run(p.body, scope);
    } catch (e) {
      if (e === RETURN) return;
      throw e;
    }
  }

  function setVar(scope, name, value, line) {
    let s = scope;
    while (s && !Object.prototype.hasOwnProperty.call(s, name)) s = Object.getPrototypeOf(s);
    if (s) { s[name] = value; return; }
    const g = globals[name];
    if (!g) fail(line, "e_unknown_name", { name }, `"${name}" has no value. Declare it first, like VAR num ${name} := 0;`);
    if (g.kind === "CONST") fail(line, "e_const_assign", { name }, `${name} is CONST: it can't change`);
    g.value = convert(g.type, value, line, name, spec);
  }

  function* run(list, scope) {
    for (const ins of list) {
      ctx.setLine(ins.line);
      if (robot.fault) fail(ins.line, "e_fault", { msg: robot.fault.message }, robot.fault.message);
      if (robot.estop) fail(ins.line, "e_estop", {}, "Emergency stop");
      if (++busy > 5000) fail(ins.line, "e_busy", {}, "This loop never moves or waits, so the controller stopped it");
      switch (ins.op) {
        case "ASSIGN": setVar(scope, ins.name, evaluate(ins.expr, scope, ins.line), ins.line); break;
        case "RETURN": throw RETURN;
        case "FOR": {
          const from = asNum(evaluate(ins.from, scope, ins.line), ins.line, "FROM");
          const to = asNum(evaluate(ins.to, scope, ins.line), ins.line, "TO");
          const step = asNum(evaluate(ins.step, scope, ins.line), ins.line, "STEP");
          if (step === 0) fail(ins.line, "e_step_zero", {}, "STEP can't be 0");
          const inner = Object.create(scope);
          let n = 0;
          for (let i = from; step > 0 ? i <= to : i >= to; i += step) {
            if (++n > 1000) fail(ins.line, "e_loop_long", {}, "This loop runs more than 1000 times");
            inner[ins.v] = i;
            yield* run(ins.body, inner);
          }
          break;
        }
        case "WHILE": {
          let n = 0;
          for (;;) {
            const c = evaluate(ins.cond, scope, ins.line);
            if (typeof c !== "boolean") fail(ins.line, "e_need_bool", { name: "WHILE" }, "WHILE needs a condition that is TRUE or FALSE");
            if (!c) break;
            if (++n > 10000) fail(ins.line, "e_loop_long", {}, "This loop runs too many times");
            yield* run(ins.body, scope);
            ctx.setLine(ins.line);
          }
          break;
        }
        case "IF": {
          for (const br of ins.branches) {
            const c = br.cond ? evaluate(br.cond, scope, ins.line) : true;
            if (typeof c !== "boolean") fail(ins.line, "e_need_bool", { name: "IF" }, "IF needs a condition that is TRUE or FALSE");
            if (c) { yield* run(br.body, scope); break; }
          }
          break;
        }
        case "CALL": yield* instruction(ins, scope); break;
        default: break;
      }
      if (robot.fault) fail(ins.line, "e_fault", { msg: robot.fault.message }, robot.fault.message);
    }
  }

  function* instruction(ins, scope) {
    const { name, line } = ins;
    switch (name) {
      case "MoveJ":
      case "MoveL": {
        const m = moveArgs(ins, scope, 4);
        const local = toPose(m.target, line, name);
        const pose = mul(m.wobj, local);
        busy = 0;
        if (name === "MoveJ") {
          const sol = ik(spec, pose, robot.queueEnd());
          if (!sol) fail(line, "e_reach", { x: Math.round(pose.p[0] * 1000), y: Math.round(pose.p[1] * 1000), z: Math.round(pose.p[2] * 1000) }, "Out of reach or past a joint limit");
          const r = robot.moveJ(sol.q, { label: "MoveJ", speed: m.frac });
          if (r.error) fail(line, "e_robot", { msg: r.error }, r.error);
        } else {
          const r = robot.moveL(pose, { label: "MoveL", speed: m.frac });
          if (r.error) fail(line, "e_robot", { msg: r.error }, r.error);
        }
        yield { until: moveDone };
        return;
      }
      case "MoveAbsJ": {
        const m = moveArgs(ins, scope, 4);
        const j = toJoints(m.target, line, "MoveAbsJ", spec.dh.length);
        busy = 0;
        const r = robot.moveJ(j.q.map((d) => d * RAD), { label: "MoveAbsJ", speed: m.frac });
        if (r.error) fail(line, "e_robot", { msg: r.error }, r.error);
        yield { until: moveDone };
        return;
      }
      case "SetDO": {
        if (ins.args.length !== 2 || ins.args[0].k !== "name") fail(line, "e_setdo", { list: OUTPUTS.join(", ") }, `Write SetDO doGrip, 1; Outputs: ${OUTPUTS.join(", ")}`);
        const sig = ins.args[0].v;
        if (!OUTPUTS.includes(sig)) fail(line, "e_no_output", { name: sig, list: OUTPUTS.join(", ") }, `${sig} isn't an output. Outputs: ${OUTPUTS.join(", ")}`);
        const v = evaluate(ins.args[1], scope, line);
        if (v !== 0 && v !== 1) fail(line, "e_bit", {}, "A signal is 0 or 1");
        ctx.io.set(sig, v);
        return;
      }
      case "WaitDI": {
        if (ins.args.length !== 2 || ins.args[0].k !== "name") fail(line, "e_waitdi", { list: INPUTS.join(", ") }, `Write WaitDI diGripped, 1; Inputs: ${INPUTS.join(", ")}`);
        const sig = ins.args[0].v;
        if (!INPUTS.includes(sig)) fail(line, "e_no_input", { name: sig, list: INPUTS.join(", ") }, `${sig} isn't an input. Inputs: ${INPUTS.join(", ")}`);
        const want = evaluate(ins.args[1], scope, line);
        if (want !== 0 && want !== 1) fail(line, "e_bit", {}, "A signal is 0 or 1");
        const max = ins.sw.MaxTime ? asNum(evaluate(ins.sw.MaxTime, scope, line), line, "MaxTime") : null;
        busy = 0;
        let waited = 0, told = false;
        while (ctx.io.get(sig) !== want) {
          if (max != null && waited >= max) fail(line, "e_waitdi_time", { name: sig, v: want, s: max }, `${sig} didn't become ${want} within ${max} s`);
          if (!told && waited >= 5) { told = true; ctx.note("note_waiting", { name: sig, v: want }); }
          yield { wait: 0.05 };
          waited += 0.05;
          if (robot.estop) fail(line, "e_estop", {}, "Emergency stop");
        }
        return;
      }
      case "WaitTime": {
        if (ins.args.length !== 1) fail(line, "e_waittime", {}, "Write WaitTime 0.5; (seconds)");
        const s = asNum(evaluate(ins.args[0], scope, line), line, "WaitTime");
        if (!(s >= 0 && s <= 60)) fail(line, "e_waittime", {}, "Write WaitTime 0.5; (seconds)");
        busy = 0;
        yield { wait: s };
        return;
      }
      case "TPWrite": {
        if (ins.args.length !== 1) fail(line, "e_tpwrite", {}, 'Write TPWrite "text";');
        const text = evaluate(ins.args[0], scope, line);
        if (typeof text !== "string") fail(line, "e_tpwrite", {}, 'Write TPWrite "text";');
        let out = text;
        if (ins.sw.Num) out += String(Math.round(asNum(evaluate(ins.sw.Num, scope, line), line, "\\Num") * 1000) / 1000);
        if (ins.sw.Pos) {
          const p = toPose(evaluate(ins.sw.Pos, scope, line), line, "\\Pos");
          out += `[${p.p.map((v) => r1(v * 1000)).join(",")}]`;
        }
        ctx.print(out);
        return;
      }
      case "Stop": {
        busy = 0;
        ctx.pause();
        yield { wait: 0 };
        return;
      }
      default:
        yield* call(name, ins.args, line);
    }
  }

  // FOR variables live in a child scope (Object.create): reads fall through to the PROC's VARs
  yield* call("main", [], 0);
}

const RETURN = { return: true };

// ---------------------------------------------------------------- examples
export const SAMPLE_INDUSTRIAL = {
  pick: (spec) => {
    const servo = spec.kind === "servo";
    // pick from the red block's start, place on the first pad (robot frame, mm); tool pointing down = [0,1,0,0]
    const pick = servo ? [150, -60, 11] : [380, -160, 22.5];
    const place = servo ? [50, 120, 11] : [200, 420, 22.5];
    const up = servo ? 40 : 80;
    const fmt = (p) => `[[${p.join(",")}],[0,1,0,0],[0,0,0,0],[9E9,9E9,9E9,9E9,9E9,9E9]]`;
    return `MODULE PickPlace
  ! Pick the red block and put it on the first pad.
  ! Positions in mm; [0,1,0,0] means the tool points straight down.
  CONST robtarget pPick := ${fmt(pick)};
  CONST robtarget pPlace := ${fmt(place)};

  PROC main()
    SetDO doGrip, 0;
    MoveJ Offs(pPick, 0, 0, ${up}), v500, fine, tGripper;
    MoveL pPick, v100, fine, tGripper;
    SetDO doGrip, 1;
    WaitDI diGripped, 1 \\MaxTime:=2;
    MoveL Offs(pPick, 0, 0, ${up}), v200, fine, tGripper;
    MoveJ Offs(pPlace, 0, 0, ${up}), v500, fine, tGripper;
    MoveL pPlace, v100, fine, tGripper;
    SetDO doGrip, 0;
    WaitTime 0.3;
    MoveL Offs(pPlace, 0, 0, ${up}), v200, fine, tGripper;
    TPWrite "Done";
  ENDPROC
ENDMODULE
`;
  },
  wobj: (spec) => {
    const servo = spec.kind === "servo";
    const o = servo ? [100, -40, 40] : [300, -100, 120];
    const s = servo ? 40 : 120;
    return `MODULE Square
  ! A square drawn in a work object. Change wobjTable's position and the
  ! whole square moves with it: the points don't change.
  PERS wobjdata wobjTable := [FALSE,TRUE,"",[[${o.join(",")}],[1,0,0,0]],[[0,0,0],[1,0,0,0]]];
  CONST robtarget pCorner := [[0,0,0],[0,1,0,0],[0,0,0,0],[9E9,9E9,9E9,9E9,9E9,9E9]];

  PROC main()
    MoveJ pCorner, v500, fine, tGripper \\WObj:=wobjTable;
    FOR i FROM 1 TO 2 DO
      MoveL Offs(pCorner, ${s}, 0, 0), v200, fine, tGripper \\WObj:=wobjTable;
      MoveL Offs(pCorner, ${s}, ${s}, 0), v200, fine, tGripper \\WObj:=wobjTable;
      MoveL Offs(pCorner, 0, ${s}, 0), v200, fine, tGripper \\WObj:=wobjTable;
      MoveL pCorner, v200, fine, tGripper \\WObj:=wobjTable;
      TPWrite "Lap " \\Num:=i;
    ENDFOR
  ENDPROC
ENDMODULE
`;
  },
  teach: () => `MODULE MyProgram
  ! Jog the arm, press Teach: a point appears here at the cursor.

  PROC main()
    ! MoveJ p10, v500, fine, tGripper;
  ENDPROC
ENDMODULE
`,
};
