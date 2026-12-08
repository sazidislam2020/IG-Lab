// async Python for the drone lab's Industrial mode, on Skulpt (which has no async/await and no asyncio).
//
// 1. transform(): a small source rewrite, keeping a line map so errors point at the student's own lines:
//      async def f(...):      ->  @_coroutine            (one extra line)
//                                 def f(...):
//      await EXPR             ->  _await(EXPR)           (EXPR: a name with its calls, dots and [ ])
//      async for X in E:      ->  for X in _aiter(E):
//    Calling an async function gives a Coroutine; awaiting it runs it right there. Waiting (sleep, a drone
//    command, a telemetry sample) suspends the Skulpt execution on a promise.
// 2. Tasks (asyncio.create_task, gather) are separate Skulpt executions running at the same time: they take
//    turns at their waits, like asyncio's event loop. task.cancel() raises CancelledError at the task's
//    current wait (or its next one), exactly where asyncio would.
// 3. asyncio.sleep and loop.time() use the lab's clock (simulated seconds), so a paused tab pauses the program.

// ---------------------------------------------------------------- source transform

const isIdStart = (c) => /[A-Za-z_]/.test(c);
const isId = (c) => /[A-Za-z0-9_]/.test(c);

/** Positions of code (not strings or comments): calls fn(i) for each start of an identifier. */
function scanWords(src, fn) {
  let i = 0;
  const n = src.length;
  while (i < n) {
    const c = src[i];
    if (c === "#") {
      while (i < n && src[i] !== "\n") i++;
    } else if (c === '"' || c === "'") {
      i = skipString(src, i);
    } else if (isIdStart(c) && (i === 0 || !isId(src[i - 1]))) {
      // string prefixes: f"", r"", b"", rb"" ...
      let j = i;
      while (j < n && isId(src[j])) j++;
      const word = src.slice(i, j);
      if ((src[j] === '"' || src[j] === "'") && /^[rbfuRBFU]{1,2}$/.test(word)) {
        i = skipString(src, j);
        continue;
      }
      fn(i, word);
      i = j;
    } else i++;
  }
}

function skipString(src, i) {
  const q = src[i];
  const triple = src.slice(i, i + 3) === q.repeat(3);
  const end = triple ? q.repeat(3) : q;
  i += end.length;
  while (i < src.length) {
    if (src[i] === "\\") { i += 2; continue; }
    if (src.startsWith(end, i)) return i + end.length;
    if (!triple && src[i] === "\n") return i; // unclosed: let Python report it
    i++;
  }
  return i;
}

/** End of a bracket group starting at i (src[i] is ( [ or {). */
function skipGroup(src, i) {
  const open = src[i], close = { "(": ")", "[": "]", "{": "}" }[open];
  let depth = 0;
  while (i < src.length) {
    const c = src[i];
    if (c === '"' || c === "'") { i = skipString(src, i); continue; }
    if (c === "#") { while (i < src.length && src[i] !== "\n") i++; continue; }
    if (c === "(" || c === "[" || c === "{") depth++;
    else if (c === ")" || c === "]" || c === "}") {
      depth--;
      if (depth === 0) return c === close ? i + 1 : i + 1;
    }
    i++;
  }
  return i;
}

/** End of the primary expression after `await` at i: atom, then .name ( ) [ ] trailers. */
function primaryEnd(src, i) {
  while (src[i] === " " || src[i] === "\t") i++;
  const start = i;
  const c = src[i];
  if (c === "(" || c === "[" || c === "{") i = skipGroup(src, i);
  else if (c === '"' || c === "'") i = skipString(src, i);
  else if (isId(c)) {
    while (i < src.length && isId(src[i])) i++;
    if (src[i] === '"' || src[i] === "'") i = skipString(src, i);
  } else return { start, end: start };
  for (;;) {
    let j = i;
    while (src[j] === " " || src[j] === "\t") j++;
    if (src[j] === ".") {
      j++;
      while (src[j] === " " || src[j] === "\t") j++;
      if (!isIdStart(src[j] || "")) break;
      while (j < src.length && isId(src[j])) j++;
      i = j;
    } else if (src[j] === "(" || src[j] === "[") {
      i = skipGroup(src, j);
    } else break;
  }
  return { start, end: i };
}

/** End of a for-header's iterable: the ":" at bracket depth 0. */
function headerColon(src, i) {
  while (i < src.length) {
    const c = src[i];
    if (c === '"' || c === "'") { i = skipString(src, i); continue; }
    if (c === "(" || c === "[" || c === "{") { i = skipGroup(src, i); continue; }
    if (c === ":" || c === "\n") return i;
    i++;
  }
  return i;
}

/**
 * Rewrite async syntax for Skulpt. Returns { code, lineOf } where lineOf(n) gives the student's line for a
 * line n of the rewritten code.
 */
export function transform(src) {
  src = src.replace(/\r\n?/g, "\n");
  const edits = []; // { at, del, ins }
  const words = [];
  scanWords(src, (i, w) => words.push([i, w]));
  for (let k = 0; k < words.length; k++) {
    const [i, w] = words[k];
    if (w === "async") {
      const next = words[k + 1];
      if (!next) continue;
      const gap = src.slice(i + 5, next[0]);
      if (!/^[ \t]+$/.test(gap)) continue;
      if (next[1] === "def") {
        const lineStart = src.lastIndexOf("\n", i - 1) + 1;
        const indent = src.slice(lineStart, i);
        if (!/^[ \t]*$/.test(indent)) continue;
        edits.push({ at: i, del: next[0] - i, ins: "@_coroutine\n" + indent, newLine: true });
      } else if (next[1] === "for") {
        edits.push({ at: i, del: next[0] - i, ins: "" });
        // find " in " at depth 0 after the target, then wrap the iterable up to the ":"
        let inAt = -1;
        for (let m = k + 2; m < words.length; m++) {
          if (words[m][1] === "in") { inAt = words[m][0]; break; }
          if (src.slice(next[0], words[m][0]).includes("\n")) break;
        }
        if (inAt < 0) continue;
        let s = inAt + 2;
        while (src[s] === " " || src[s] === "\t") s++;
        const colon = headerColon(src, s);
        let e = colon;
        while (e > s && (src[e - 1] === " " || src[e - 1] === "\t")) e--;
        edits.push({ at: s, del: 0, ins: "_aiter(" });
        edits.push({ at: e, del: 0, ins: ")" });
      }
    } else if (w === "await") {
      edits.push({ await: true, at: i });
    }
  }
  // apply from the end, so earlier positions stay right; awaits re-scan their operand in the current text
  edits.sort((a, b) => b.at - a.at || (a.await ? 1 : -1));
  let out = src;
  const inserted = []; // original line numbers (1-based) before which a line was added
  for (const e of edits) {
    if (e.await) {
      const { start, end } = primaryEnd(out, e.at + 5);
      if (end === start) continue; // "await" alone: let Python report it
      out = out.slice(0, e.at) + "_await(" + out.slice(start, end) + ")" + out.slice(end);
    } else {
      out = out.slice(0, e.at) + e.ins + out.slice(e.at + e.del);
      if (e.newLine) inserted.push(src.slice(0, e.at).split("\n").length);
    }
  }
  inserted.sort((a, b) => a - b);
  return { code: out, lineOf: (n) => originalLine(n, inserted) };
}

function originalLine(n, inserted) {
  // walk the inserts in order: each one shifts every later line down by one
  let shift = 0;
  for (let k = 0; k < inserted.length; k++) {
    const newPos = inserted[k] + shift; // the decorator line in the new text
    if (n < newPos) break;
    if (n === newPos) return inserted[k]; // the decorator itself: report the def's line
    shift++;
  }
  return n - shift;
}

// ---------------------------------------------------------------- Python side

// Core helpers, made builtins (_coroutine, _await, _aiter, ...) before the program runs.
const AIO = `
class CancelledError(BaseException):
    pass

class InvalidStateError(Exception):
    pass

class TimeoutError(Exception):
    pass

class Coroutine:
    def __init__(self, fn, a, k):
        self.fn = fn
        self.a = a
        self.k = k
        self.used = False
    def __repr__(self):
        return "<coroutine " + getattr(self.fn, "__name__", "?") + ">"
    def run_now(self):
        if self.used:
            raise RuntimeError("cannot reuse already awaited coroutine")
        self.used = True
        return self.fn(*self.a, **self.k)

def coroutine(fn):
    def make(*a, **k):
        return Coroutine(fn, a, k)
    make.__name__ = getattr(fn, "__name__", "coroutine")
    return make

class Task:
    def __init__(self, coro, name=None):
        if not isinstance(coro, Coroutine):
            raise TypeError("a coroutine was expected, got " + repr(coro))
        coro.used = True
        self.coro = coro
        self.name = name
        self.id = _task_spawn(self.body)
    def body(self):
        return self.coro.fn(*self.coro.a, **self.coro.k)
    def cancel(self, msg=None):
        return _task_cancel(self.id)
    def done(self):
        return _task_state(self.id) != "running"
    def cancelled(self):
        return _task_state(self.id) == "cancelled"
    def result(self):
        if not self.done():
            raise InvalidStateError("Result is not set.")
        return _task_join(self.id)
    def get_name(self):
        return self.name or ("Task-" + str(self.id))
    def __repr__(self):
        return "<Task " + self.get_name() + " " + _task_state(self.id) + ">"

def await_(x):
    if isinstance(x, Coroutine):
        return x.run_now()
    if isinstance(x, Task):
        return _task_join(x.id)
    raise TypeError("object " + type(x).__name__ + " can't be used in 'await' expression")

def aiter_(x):
    if isinstance(x, Coroutine):
        x = x.run_now()
    return iter(x)
`;

const ASYNCIO = `# A small asyncio for the Ignite Lab drone lab. The names match Python's asyncio.
CancelledError = _aio.CancelledError
TimeoutError = _aio.TimeoutError
InvalidStateError = _aio.InvalidStateError
Task = _aio.Task

def run(main):
    try:
        return _await(main)
    finally:
        _task_cancel_all()

async def sleep(delay, result=None):
    _clock_sleep(delay)
    return result

def create_task(coro, name=None):
    return Task(coro, name)

ensure_future = create_task

async def gather(*aws, return_exceptions=False):
    tasks = [a if isinstance(a, Task) else Task(a) for a in aws]
    out = []
    for t in tasks:
        try:
            out.append(await t)
        except CancelledError:
            raise
        except Exception as e:
            if not return_exceptions:
                raise
            out.append(e)
    return out

async def wait_for(aw, timeout):
    t = aw if isinstance(aw, Task) else Task(aw)
    if timeout is not None:
        _task_deadline(t.id, timeout)
    try:
        return await t
    except CancelledError:
        if _task_timed_out(t.id):
            raise TimeoutError()
        raise

class _Loop:
    def time(self):
        return _clock_now()

_loop = _Loop()

def get_running_loop():
    return _loop

def get_event_loop():
    return _loop

def current_task():
    return None
`;

// ---------------------------------------------------------------- the runner

let aioModule = null;

/**
 * Run async Python. opts:
 *   modules: { "name.py" or "pkg/__init__.py": python source } (rewritten like the program)
 *   builtins: { name: fn(...jsArgs) -> value | Promise }   plain JS values in and out
 *   clock: { now(): seconds, after(seconds): Promise }
 *   onPrint(text), shouldStop(), onTaskError(err), idleLimitMs, Halt, describe (from python.js)
 *   control: an object; runAsync sets control.stop() (ends every task at once)
 * Resolves to { ok, error?, halted?, exit? }.
 */
export async function runAsync(Sk, code, opts) {
  const { modules = {}, builtins = {}, clock, onPrint, shouldStop, onTaskError, idleLimitMs = 4000, Halt, describe } = opts;
  const main = transform(code);
  const libs = { "asyncio.py": transform(ASYNCIO).code };
  for (const [name, src] of Object.entries(modules)) libs[name] = transform(src).code;

  let lastActive = Date.now();
  let halted = null;
  const tasks = [];
  let Cancelled = null;
  // the Stop button: every task waiting on something ends now
  if (opts.control) {
    opts.control.stop = () => {
      halted = halted || new Halt("stopped");
      for (const t of tasks) if (t.halt) t.halt(halted);
    };
  }

  Sk.configure({
    output: (t) => onPrint(t),
    read: (f) => {
      const short = f.replace(/^(\.\/)?src\/lib\//, "");
      if (libs[short] !== undefined) return libs[short];
      if (Sk.builtinFiles?.files[f] !== undefined) return Sk.builtinFiles.files[f];
      throw new Sk.builtin.ImportError("No module named " + f);
    },
    __future__: Sk.python3,
    execLimit: null,
    yieldLimit: 50,
    killableWhile: true,
    killableFor: true,
  });

  const def = (name, fn) => { Sk.builtins[name] = new Sk.builtin.func(fn); };
  const names = [];
  const add = (name, fn) => { names.push(name); def(name, fn); };
  const toJs = (v) => Sk.ffi.remapToJs(v);
  const toPy = (v) => Sk.ffi.remapToPy(v ?? null);
  const suspend = (promise) => Sk.misceval.promiseToSuspension(promise.then(toPy));

  // ---- tasks
  const handlers = (task) => ({
    "Sk.promise": (r) => new Promise((resolve, reject) => {
      const go = () => {
        task.wake = null;
        lastActive = Date.now();
        if (halted) { reject(halted); return; }
        try { resolve(r.resume()); } catch (e) { reject(e); }
      };
      if (task.cancelReq) {
        task.cancelReq = false;
        r.data.error = Sk.misceval.callsimArray(Cancelled, []);
        Promise.resolve().then(go);
        return;
      }
      task.wake = (err) => { if (task.wake) { if (err) r.data.error = err; go(); } };
      task.halt = (h) => { if (task.wake) { task.wake = null; reject(h); } };
      r.data.promise.then((v) => { if (task.wake) { r.data.result = v; go(); } }, (e) => { if (task.wake) { r.data.error = e; go(); } });
    }),
    "*": () => {
      if (shouldStop()) { halted = halted || new Halt("stopped"); throw halted; }
      if (Date.now() - lastActive > idleLimitMs) throw new Sk.builtin.RuntimeError("__idle__");
      return null;
    },
  });

  const startTask = (fnBody) => {
    const task = { id: tasks.length, state: "running", wake: null, halt: null, cancelReq: false, joined: false, timedOut: false };
    tasks.push(task);
    task.promise = new Promise((resolve, reject) => {
      Promise.resolve().then(() => {
        if (halted) { reject(halted); return; }
        Sk.misceval.asyncToPromise(fnBody, handlers(task)).then(resolve, reject);
      });
    });
    task.promise.then(
      (v) => { task.state = "done"; task.value = v; },
      (e) => {
        task.error = e;
        const cancelled = Cancelled && e instanceof Cancelled;
        task.state = cancelled ? "cancelled" : "failed";
        if (!cancelled && !task.joined && !(e instanceof Halt) && task.id > 0 && onTaskError) onTaskError(describeErr(e));
      }
    );
    return task;
  };

  const cancel = (task) => {
    if (task.state !== "running") return false;
    if (task.wake) task.wake(Sk.misceval.callsimArray(Cancelled, []));
    else task.cancelReq = true;
    return true;
  };

  add("_task_spawn", (body) => toPy(startTask(() => Sk.misceval.callsimOrSuspendArray(body, [])).id));
  add("_task_cancel", (id) => toPy(cancel(tasks[toJs(id)])));
  add("_task_state", (id) => toPy(tasks[toJs(id)].state));
  add("_task_timed_out", (id) => toPy(tasks[toJs(id)].timedOut));
  add("_task_deadline", (id, sec) => {
    const task = tasks[toJs(id)];
    clock.after(toJs(sec)).then(() => { if (task.state === "running") { task.timedOut = true; cancel(task); } });
    return Sk.builtin.none.none$;
  });
  add("_task_join", (id) => {
    const task = tasks[toJs(id)];
    task.joined = true;
    if (task.state === "done") return task.value;
    if (task.state !== "running") throw task.error;
    return Sk.misceval.promiseToSuspension(task.promise);
  });
  add("_task_cancel_all", () => {
    for (const t of tasks) if (t.id > 0) cancel(t);
    return Sk.builtin.none.none$;
  });
  add("_clock_now", () => new Sk.builtin.float_(clock.now()));
  add("_clock_sleep", (sec) => {
    const s = toJs(sec);
    if (typeof s !== "number" || !Number.isFinite(s)) throw new Sk.builtin.TypeError("sleep() needs a number of seconds");
    return suspend(clock.after(Math.max(0, s)));
  });

  for (const [name, fn] of Object.entries(builtins)) {
    add(name, (...pyArgs) => {
      let out;
      try {
        out = fn(...pyArgs.map(toJs));
      } catch (e) {
        if (e instanceof Halt) throw e;
        throw new Sk.builtin.RuntimeError(String(e?.message || e));
      }
      if (out && typeof out.then === "function") return suspend(out);
      return toPy(out);
    });
  }

  function describeErr(e) {
    const err = describe(Sk, e);
    if (err.lines) {
      // the innermost line in the student's program
      const own = err.lines.find((l) => l.file === "<stdin>.py");
      err.line = own ? main.lineOf(own.line) : null;
    }
    return err;
  }

  try {
    // the core helpers (once per page; builtins survive between runs)
    if (!aioModule) {
      libs["_aio.py"] = AIO;
      aioModule = await Sk.misceval.asyncToPromise(() => Sk.importModule("_aio", false, true));
    }
    const get = (n) => aioModule.tp$getattr(new Sk.builtin.str(n));
    Sk.builtins._aio = aioModule;
    Sk.builtins._coroutine = get("coroutine");
    Sk.builtins._await = get("await_");
    Sk.builtins._aiter = get("aiter_");
    Cancelled = get("CancelledError");

    const first = startTask(() => Sk.importMainWithBody("<stdin>", false, main.code, true));
    try {
      await first.promise;
    } finally {
      // asyncio.run cancels what is left; a program without asyncio.run may leave tasks running
      for (const t of tasks) if (t.id > 0) cancel(t);
      await Promise.race([Promise.allSettled(tasks.map((t) => t.promise)), new Promise((r) => setTimeout(r, 300))]);
    }
    return { ok: true };
  } catch (e) {
    for (const t of tasks) if (t.halt && t.state === "running") t.halt(halted || new Halt("stopped"));
    if (e instanceof Halt) return { ok: false, halted: e.reason };
    const err = describeErr(e);
    if (err.halt) return { ok: false, halted: err.halt };
    if (err.type === "SystemExit") return { ok: true, exit: err.message };
    return { ok: false, error: err };
  } finally {
    for (const name of names) delete Sk.builtins[name];
  }
}
