// Runs learner JavaScript in a throwaway Web Worker made from a Blob, so it
// can't freeze or touch the page. console.log is captured; the worker is
// killed after the time limit. Nothing is sent to any server.
const WORKER_SRC = `
const fmt = (v) => {
  if (typeof v === "string") return v;
  try { return typeof v === "object" && v !== null ? JSON.stringify(v) : String(v); } catch (e) { return String(v); }
};
self.onmessage = (e) => {
  const out = [];
  const log = (...a) => { if (out.length < 500) out.push(a.map(fmt).join(" ")); };
  const console = { log, info: log, warn: log, error: log };
  // no network or extra scripts from the exercise
  self.fetch = undefined; self.XMLHttpRequest = undefined; self.WebSocket = undefined; self.importScripts = undefined;
  try {
    new Function("console", '"use strict";\\n' + e.data)(console);
    self.postMessage({ ok: true, out });
  } catch (err) {
    const line = /<anonymous>:(\\d+)/.exec(String(err && err.stack))?.[1];
    self.postMessage({ ok: false, out, error: (err && err.name ? err.name + ": " : "") + (err && err.message ? err.message : String(err)), line: line ? Number(line) - 3 : null });
  }
};`;

let url = null;

/** Resolves { ok, out: string[], error?, timeout? }. */
export function runJs(code, ms = 2000) {
  return new Promise((resolve) => {
    let w;
    try {
      if (!url) url = URL.createObjectURL(new Blob([WORKER_SRC], { type: "text/javascript" }));
      w = new Worker(url);
    } catch {
      resolve({ ok: false, out: [], error: "worker" });
      return;
    }
    const timer = setTimeout(() => {
      w.terminate();
      resolve({ ok: false, out: [], timeout: true });
    }, ms);
    w.onmessage = (e) => {
      clearTimeout(timer);
      w.terminate();
      resolve(e.data);
    };
    w.onerror = (e) => {
      e.preventDefault?.();
      clearTimeout(timer);
      w.terminate();
      resolve({ ok: false, out: [], error: e.message || "Error" });
    };
    w.postMessage(code);
  });
}

/** Compare output lines with the expected ones. */
export function grade(out, expected) {
  const got = out.map((s) => s.trim()).filter((s, i, a) => s !== "" || i < a.length - 1);
  while (got.length && got[got.length - 1] === "") got.pop();
  for (let i = 0; i < expected.length; i++) {
    if (got[i] !== expected[i]) return { pass: false, line: i + 1, want: expected[i], got: got[i] };
  }
  if (got.length > expected.length) return { pass: false, line: expected.length + 1, want: null, got: got[expected.length] };
  return { pass: true };
}
