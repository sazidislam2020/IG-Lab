// Runs students' Python in the browser with Skulpt (MIT licence), loaded only when the drone lab
// runs its first program (~230 KB compressed). Drone commands pause the program until the drone
// has finished the move, so code reads like it would for a real drone.
import skulptUrl from "skulpt/dist/skulpt.min.js?url";
import stdlibUrl from "skulpt/dist/skulpt-stdlib.js?url";

let loading = null;

function script(src) {
  return new Promise((resolve, reject) => {
    const s = document.createElement("script");
    s.src = src;
    s.async = false;
    s.onload = resolve;
    s.onerror = () => reject(new Error("load_failed"));
    document.head.appendChild(s);
  });
}

export function loadPython() {
  if (!loading) {
    loading = (async () => {
      if (!window.Sk) await script(skulptUrl);
      if (!window.Sk.builtinFiles) await script(stdlibUrl);
      return window.Sk;
    })();
    loading.catch(() => { loading = null; });
  }
  return loading;
}

/** Thrown to end a program on purpose (Stop pressed, or the drone crashed). */
export class Halt {
  constructor(reason) {
    this.reason = reason;
  }
}

/**
 * Run code. api: { name: { fn(...jsArgs) -> value | Promise, args: [min, max], sensor? } }.
 * Returns a promise of { ok, error?: { line, type, message }, halted? }.
 * shouldStop() is polled while the program runs; a long stretch of code that never calls a
 * drone command ends with a "loop never ends" error.
 */
export async function runPython(code, api, { onPrint, shouldStop, idleLimitMs = 4000 }) {
  const Sk = await loadPython();
  let lastCommand = Date.now();
  let halted = null;

  Sk.configure({
    output: (t) => onPrint(t),
    read: (f) => {
      if (Sk.builtinFiles?.files[f] !== undefined) return Sk.builtinFiles.files[f];
      throw new Sk.builtin.ImportError("No module named " + f);
    },
    __future__: Sk.python3,
    execLimit: null,
    yieldLimit: 50,
    killableWhile: true,
    killableFor: true,
  });

  for (const [name, spec] of Object.entries(api)) {
    const f = function (...pyArgs) {
      const [min, max] = spec.args;
      if (pyArgs.length < min || pyArgs.length > max) {
        const want = min === max ? `${min}` : `${min} to ${max}`;
        throw new Sk.builtin.TypeError(`${name}() takes ${want} argument${max === 1 ? "" : "s"} (${pyArgs.length} given)`);
      }
      const js = pyArgs.map((a) => Sk.ffi.remapToJs(a));
      for (const v of js) {
        if (spec.numbers && (typeof v !== "number" || !Number.isFinite(v))) throw new Sk.builtin.TypeError(`${name}() needs numbers, for example ${name}(${spec.example || 50})`);
      }
      // reading a sensor doesn't count: a loop that only reads one never ends
      if (!spec.sensor) lastCommand = Date.now();
      let out;
      try {
        out = spec.fn(...js);
      } catch (e) {
        throw toPy(Sk, e);
      }
      if (out && typeof out.then === "function") {
        return Sk.misceval.promiseToSuspension(
          out.then(
            (v) => { lastCommand = Date.now(); return Sk.ffi.remapToPy(v ?? null); },
            (e) => { lastCommand = Date.now(); throw toPy(Sk, e); }
          )
        );
      }
      return Sk.ffi.remapToPy(out ?? null);
    };
    Sk.builtins[name] = new Sk.builtin.func(f);
  }

  const onYield = () => {
    if (shouldStop()) {
      halted = new Halt("stopped");
      throw halted;
    }
    if (Date.now() - lastCommand > idleLimitMs) throw new Sk.builtin.RuntimeError("__idle__");
    return null;
  };

  try {
    // any wait (a drone command, time.sleep) counts as the program doing something
    const onPromise = (r) => r.data.promise.then(
      (v) => { lastCommand = Date.now(); r.data.result = v; return r.resume(); },
      (e) => { lastCommand = Date.now(); r.data.error = e; return r.resume(); }
    );
    await Sk.misceval.asyncToPromise(() => Sk.importMainWithBody("<stdin>", false, code, true), { "Sk.promise": onPromise, "*": onYield });
    return { ok: true };
  } catch (e) {
    if (e instanceof Halt) return { ok: false, halted: e.reason };
    const err = describe(Sk, e);
    if (err.halt) return { ok: false, halted: err.halt };
    return { ok: false, error: err };
  } finally {
    for (const name of Object.keys(api)) delete Sk.builtins[name];
  }
}

// JS errors from drone commands become Python RuntimeErrors carrying the i18n key.
export function toPy(Sk, e) {
  if (e instanceof Halt) return e;
  if (e && e.key) {
    const err = new Sk.builtin.RuntimeError("__drone__:" + e.key + ":" + JSON.stringify(e.vars || {}));
    return err;
  }
  return new Sk.builtin.RuntimeError(String(e?.message || e));
}

export function describe(Sk, e) {
  if (e instanceof Halt) return { halt: e.reason };
  let type = "Error", message = String(e), line = null, lines = null;
  if (e instanceof Sk.builtin.BaseException) {
    type = e.tp$name;
    const args = e.args?.v || [];
    message = args.length ? Sk.ffi.remapToJs(args[0]) : "";
    if (Array.isArray(message)) message = message.join(" ");
    message = String(message);
    const tb = e.traceback || [];
    if (tb.length) line = tb[0].lineno;
    lines = tb.map((t) => ({ file: t.filename, line: t.lineno }));
  }
  if (message === "__idle__") return { type: "idle", message: "", line, lines };
  if (message.startsWith("__drone__:")) {
    const [, key, vars] = message.match(/^__drone__:([^:]+):(.*)$/) || [];
    if (key === "halt") return { halt: "stopped" };
    let v = {};
    try { v = JSON.parse(vars); } catch { /* keep empty */ }
    return { type: "drone", key, vars: v, line, lines };
  }
  return { type, message, line, lines };
}
