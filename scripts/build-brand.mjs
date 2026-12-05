// Builds the Ignite Lab logo files from src/components/brand/logoParts.js.
//
//   node scripts/build-brand.mjs            SVGs + PNG icons + videos
//   node scripts/build-brand.mjs --no-video SVGs + PNG icons only
//
// Needs Google Chrome or Microsoft Edge (renders the PNGs and video frames,
// headless) and, for the videos, an ffmpeg with libvpx-vp9, prores_ks and
// libx264. Set CHROME=... or FFMPEG=... if they are not found automatically.

import { spawn, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { BRAND, MARK, WORDMARK, markSVG } from "../src/components/brand/logoParts.js";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const BRAND_DIR = join(ROOT, "brand");
const LOGO_DIR = join(BRAND_DIR, "logo");
const VIDEO_DIR = join(BRAND_DIR, "video");
const ICON_DIR = join(ROOT, "public", "icons");
const WANT_VIDEO = !process.argv.includes("--no-video");

for (const d of [LOGO_DIR, VIDEO_DIR, ICON_DIR]) mkdirSync(d, { recursive: true });

// ───────────────────────── SVG building blocks ─────────────────────────

const inner = (svg) => svg.replace(/^<svg[^>]*>/, "").replace(/<\/svg>$/, "");
const markInner = (ink, accent = BRAND.accent) => inner(markSVG({ ink, accent }));

function wordmarkGroup(ink, accent = BRAND.accent, letterClass = "") {
  const cls = letterClass ? ` class="${letterClass}"` : "";
  let i = 0;
  const word = (letters) => letters
    .map(([x, d]) => `<g transform="translate(${x} 0)"><path${cls} style="--i:${i++}" d="${d}"/></g>`)
    .join("");
  return `<g fill="none" stroke-width="${WORDMARK.stroke}" stroke-linecap="round" stroke-linejoin="round">` +
    `<g stroke="${ink}">${word(WORDMARK.ignite)}</g><g stroke="${accent}">${word(WORDMARK.lab)}</g></g>`;
}

const svgDoc = (viewBox, body, extra = "") =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}"${extra}>${body}</svg>\n`;

// Horizontal lockup: mark (scaled 0.75) then the wordmark, centred on the head.
function lockupSVG(ink) {
  const markG = `<g transform="translate(-5.25 0) scale(0.75)">${markInner(ink)}</g>`;
  const wordG = `<g transform="translate(49.5 20.75)">${wordmarkGroup(ink)}</g>`;
  return svgDoc("0 0 214.5 46", markG + wordG);
}

// Stacked lockup: mark above the wordmark.
function stackedSVG(ink) {
  const k = 1.3; // mark scale; content spans x 7..57, y 1..60 on the 64 grid
  const markG = `<g transform="translate(${82.5 - 32 * k} ${-1 * k}) scale(${k})">${markInner(ink)}</g>`;
  const wordG = `<g transform="translate(0 ${59 * k + 14})">${wordmarkGroup(ink)}</g>`;
  return svgDoc(`0 0 165 ${59 * k + 14 + 20}`, markG + wordG);
}

// Square app icon: dark tile, light mark. `frac` = mark height / icon size.
function iconSVG({ rounded = true, frac = 0.62 } = {}) {
  const k = (512 * frac) / 59;
  const tile = `<rect width="512" height="512"${rounded ? ' rx="112"' : ""} fill="${BRAND.bgDark}"/>`;
  return svgDoc("0 0 512 512", tile + `<g transform="translate(256 256) scale(${k.toFixed(4)}) translate(-32 -30.5)">${markInner(BRAND.inkDark)}</g>`);
}

// Browser-tab icon: no tile, follows the browser's light/dark setting.
function faviconSVG() {
  const { head, eyes, antenna, spark, stroke } = MARK;
  const style = `<style>.i{stroke:${BRAND.inkLight}}.f{fill:${BRAND.inkLight}}@media (prefers-color-scheme:dark){.i{stroke:${BRAND.inkDark}}.f{fill:${BRAND.inkDark}}}</style>`;
  return svgDoc("3 0 58 62",
    style +
    `<rect class="i" x="${head.x}" y="${head.y}" width="${head.width}" height="${head.height}" rx="${head.rx}" fill="none" stroke-width="${stroke}"/>` +
    `<line class="i" x1="${antenna.x1}" y1="${antenna.y1}" x2="${antenna.x2}" y2="${antenna.y2}" stroke-width="${stroke}" stroke-linecap="round"/>` +
    eyes.map((e) => `<circle class="f" cx="${e.cx}" cy="${e.cy}" r="${e.r}"/>`).join("") +
    `<path d="${spark}" fill="${BRAND.accent}"/>`);
}

const files = {
  [join(LOGO_DIR, "ignite-lab-mark-on-light.svg")]: svgDoc(MARK.viewBox, markInner(BRAND.inkLight)),
  [join(LOGO_DIR, "ignite-lab-mark-on-dark.svg")]: svgDoc(MARK.viewBox, markInner(BRAND.inkDark)),
  [join(LOGO_DIR, "ignite-lab-mark-orange.svg")]: svgDoc(MARK.viewBox, markInner(BRAND.accent, BRAND.accent)),
  [join(LOGO_DIR, "ignite-lab-logo-on-light.svg")]: lockupSVG(BRAND.inkLight),
  [join(LOGO_DIR, "ignite-lab-logo-on-dark.svg")]: lockupSVG(BRAND.inkDark),
  [join(LOGO_DIR, "ignite-lab-stacked-on-light.svg")]: stackedSVG(BRAND.inkLight),
  [join(LOGO_DIR, "ignite-lab-stacked-on-dark.svg")]: stackedSVG(BRAND.inkDark),
  [join(LOGO_DIR, "ignite-lab-app-icon.svg")]: iconSVG(),
  [join(ROOT, "public", "favicon.svg")]: faviconSVG(),
  [join(ICON_DIR, "icon-192.svg")]: iconSVG(),
  [join(ICON_DIR, "icon-512.svg")]: iconSVG(),
  [join(ICON_DIR, "icon-maskable.svg")]: iconSVG({ rounded: false, frac: 0.5 }),
};
for (const [p, s] of Object.entries(files)) writeFileSync(p, s);
console.log(`Wrote ${Object.keys(files).length} SVG files`);

// ───────────────────────── animation page ─────────────────────────
// brand/animation.html plays the logo animation in any browser. With
// ?mode=intro|loop, ?ink=white|black, ?bg=transparent|dark|light and
// ?lockup=0 it is also the page the video frames are captured from.

const RAYS = [[1, 1], [-1, 1], [1, -1], [-1, -1]]
  .map(([dx, dy]) => `<line x1="${32 + dx * 8}" y1="${10 + dy * 8}" x2="${32 + dx * 13}" y2="${10 + dy * 13}"/>`).join("");
function animatedMarkMarkup() {
  const { head, eyes, antenna, spark, stroke } = MARK;
  return `<svg id="mark" class="ig-mark ig-mark--intro" viewBox="${MARK.viewBox}">` +
    `<rect class="ig-head" pathLength="100" x="${head.x}" y="${head.y}" width="${head.width}" height="${head.height}" rx="${head.rx}" stroke-width="${stroke}"/>` +
    `<line class="ig-ant" pathLength="100" x1="${antenna.x1}" y1="${antenna.y1}" x2="${antenna.x2}" y2="${antenna.y2}" stroke-width="${stroke}"/>` +
    `<g class="ig-eyes">${eyes.map((e) => `<circle class="ig-eye" cx="${e.cx}" cy="${e.cy}" r="${e.r}"/>`).join("")}</g>` +
    `<g class="ig-rays">${RAYS}</g><path class="ig-spark" d="${spark}"/></svg>`;
}

const logoCss = readFileSync(join(ROOT, "src", "components", "brand", "logo.css"), "utf8");
const animationHtml = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Ignite Lab — logo animation</title>
<!-- Generated by scripts/build-brand.mjs. Options: ?mode=intro|loop  ?ink=black|white  ?bg=light|dark|transparent  ?lockup=0 -->
<style>
${logoCss}
html, body { margin: 0; height: 100%; }
body { background: var(--bg); color: var(--ink); overflow: hidden; }
.stage { position: fixed; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 5vmin; }
#mark { width: 34vmin; height: 34vmin; }
.solo #mark { width: 70vmin; height: 70vmin; }
#word { width: 60vmin; height: auto; overflow: visible; }
.solo #word { display: none; }
.ig-letter { animation: ig-letter 0.4s cubic-bezier(.2, .8, .3, 1) both; animation-delay: calc(1.3s + var(--i) * 0.045s); transform-box: fill-box; }
.loop .ig-letter { animation: none; }
@keyframes ig-letter { from { opacity: 0; transform: translateY(40%); } to { opacity: 1; transform: none; } }
#replay { position: fixed; right: 16px; bottom: 16px; font: 500 13px system-ui, sans-serif; padding: 8px 14px; border-radius: 8px; border: 1px solid #8884; background: transparent; color: inherit; cursor: pointer; }
.export #replay { display: none; }
@media (prefers-reduced-motion: reduce) { .ig-letter { animation: none !important; } }
</style></head>
<body>
<div class="stage">
${animatedMarkMarkup()}
<svg id="word" viewBox="-3 -3 171 26">${wordmarkGroup("currentColor", "var(--ig-accent, #FF6B2B)", "ig-letter")}</svg>
</div>
<button id="replay" type="button">Replay</button>
<script>
  const q = new URLSearchParams(location.search);
  const mode = q.get("mode") === "loop" ? "loop" : "intro";
  const ink = q.get("ink") === "white" ? "#FAFAFA" : "#18181B";
  const bg = { light: "#FAFAFA", dark: "#09090B", transparent: "transparent" }[q.get("bg")] ||
    (ink === "#FAFAFA" ? "#09090B" : "#FAFAFA");
  document.body.style.setProperty("--ink", ink);
  document.body.style.setProperty("--bg", bg);
  document.getElementById("mark").setAttribute("class", "ig-mark ig-mark--" + mode);
  if (q.get("lockup") === "0" || mode === "loop") document.body.classList.add("solo");
  if (mode === "loop") document.body.classList.add("loop");
  if (q.has("export")) document.body.classList.add("export");
  // Frame export: pause every animation and jump to a time in milliseconds.
  window.__seek = (ms) => { for (const a of document.getAnimations()) { a.pause(); a.currentTime = ms; } };
  document.getElementById("replay").onclick = () => {
    for (const a of document.getAnimations()) { a.cancel(); a.play(); }
  };
</script>
</body></html>
`;
writeFileSync(join(BRAND_DIR, "animation.html"), animationHtml);
console.log("Wrote brand/animation.html");

// ───────────────────────── headless Chrome (CDP) ─────────────────────────

function findChrome() {
  const c = [
    process.env.CHROME,
    "C:/Program Files/Google/Chrome/Application/chrome.exe",
    "C:/Program Files (x86)/Google/Chrome/Application/chrome.exe",
    "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
    "C:/Program Files/Microsoft/Edge/Application/msedge.exe",
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    "/usr/bin/google-chrome", "/usr/bin/chromium", "/usr/bin/chromium-browser",
  ].filter(Boolean);
  return c.find((p) => existsSync(p));
}

async function openBrowser() {
  const exe = findChrome();
  if (!exe) throw new Error("Chrome or Edge not found: set CHROME=path/to/chrome");
  const profile = mkdtempSync(join(tmpdir(), "ig-brand-"));
  const port = 9300 + Math.floor(Math.random() * 500);
  const proc = spawn(exe, ["--headless=new", "--disable-gpu", "--hide-scrollbars", "--no-first-run",
    `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`, "about:blank"], { stdio: "ignore" });
  let targets;
  for (let i = 0; i < 100 && !targets; i++) {
    try { targets = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json(); }
    catch { await new Promise((r) => setTimeout(r, 100)); }
  }
  const page = targets.find((t) => t.type === "page");
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
  let id = 0;
  const pending = new Map();
  const waiters = [];
  ws.onmessage = (ev) => {
    const msg = JSON.parse(ev.data);
    if (msg.id && pending.has(msg.id)) {
      const { res, rej } = pending.get(msg.id);
      pending.delete(msg.id);
      msg.error ? rej(new Error(msg.error.message)) : res(msg.result);
    } else if (msg.method) {
      for (const w of waiters.splice(0)) if (w.method === msg.method) w.res(msg.params); else waiters.push(w);
    }
  };
  const send = (method, params = {}) => new Promise((res, rej) => {
    const n = ++id;
    pending.set(n, { res, rej });
    ws.send(JSON.stringify({ id: n, method, params }));
  });
  const once = (method) => new Promise((res) => waiters.push({ method, res }));
  await send("Page.enable");
  const api = {
    send,
    async goto(url, width, height) {
      await send("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: 1, mobile: false });
      await send("Emulation.setDefaultBackgroundColorOverride", { color: { r: 0, g: 0, b: 0, a: 0 } });
      const loaded = once("Page.loadEventFired");
      await send("Page.navigate", { url });
      await loaded;
      await send("Runtime.evaluate", { expression: "document.fonts.ready.then(() => 1)", awaitPromise: true });
    },
    async shot(file, width, height) {
      const { data } = await send("Page.captureScreenshot", { format: "png", clip: { x: 0, y: 0, width, height, scale: 1 } });
      writeFileSync(file, Buffer.from(data, "base64"));
    },
    close() {
      ws.close();
      proc.kill();
      setTimeout(() => { try { rmSync(profile, { recursive: true, force: true }); } catch { /* still locked */ } }, 1500);
    },
  };
  return api;
}

const htmlFor = (svg, size) =>
  "data:text/html;base64," + Buffer.from(
    `<!doctype html><html><body style="margin:0;background:transparent">` +
    svg.replace("<svg ", `<svg width="${size}" height="${size}" style="display:block" `) + `</body></html>`
  ).toString("base64");

// ───────────────────────── ffmpeg ─────────────────────────

function findFfmpeg() {
  const fromEnv = process.env.FFMPEG;
  if (fromEnv && existsSync(fromEnv)) return fromEnv;
  const onPath = spawnSync(process.platform === "win32" ? "where" : "which", ["ffmpeg"], { encoding: "utf8" });
  const found = onPath.status === 0 && onPath.stdout.split(/\r?\n/)[0].trim();
  return found || null;
}

function ffmpeg(exe, args) {
  const r = spawnSync(exe, ["-hide_banner", "-loglevel", "error", "-y", ...args], { stdio: "inherit" });
  if (r.status !== 0) throw new Error("ffmpeg failed: " + args.join(" "));
}

// ───────────────────────── run ─────────────────────────

const browser = await openBrowser();
try {
  // PNG icons for the site, the PWA manifest and app stores.
  const pngs = [
    [iconSVG(), 512, join(ICON_DIR, "icon-512.png")],
    [iconSVG(), 192, join(ICON_DIR, "icon-192.png")],
    [iconSVG({ rounded: false, frac: 0.5 }), 512, join(ICON_DIR, "icon-maskable-512.png")],
    [iconSVG({ rounded: false, frac: 0.5 }), 192, join(ICON_DIR, "icon-maskable-192.png")],
    [iconSVG({ rounded: false, frac: 0.55 }), 180, join(ICON_DIR, "apple-touch-icon.png")],
    [iconSVG({ frac: 0.7 }), 48, join(ICON_DIR, "favicon-48.png")],
    [iconSVG({ frac: 0.7 }), 32, join(ICON_DIR, "favicon-32.png")],
    [iconSVG({ frac: 0.72 }), 16, join(ICON_DIR, "favicon-16.png")],
    [iconSVG(), 1024, join(LOGO_DIR, "ignite-lab-app-icon-1024.png")],
    [svgDoc(MARK.viewBox, markInner(BRAND.inkLight)), 1024, join(LOGO_DIR, "ignite-lab-mark-on-light-1024.png")],
    [svgDoc(MARK.viewBox, markInner(BRAND.inkDark)), 1024, join(LOGO_DIR, "ignite-lab-mark-on-dark-1024.png")],
  ];
  for (const [svg, size, out] of pngs) {
    await browser.goto(htmlFor(svg, size), size, size);
    await browser.shot(out, size, size);
  }
  // Wide lockups as PNG too (2000 px wide, transparent).
  for (const [name, ink] of [["on-light", BRAND.inkLight], ["on-dark", BRAND.inkDark]]) {
    const w = 2000, h = Math.round((2000 * 46) / 214.5);
    const svg = lockupSVG(ink).replace("<svg ", `<svg width="${w}" height="${h}" style="display:block" `);
    await browser.goto("data:text/html;base64," + Buffer.from(`<!doctype html><body style="margin:0">${svg}`).toString("base64"), w, h);
    await browser.shot(join(LOGO_DIR, `ignite-lab-logo-${name}-2000.png`), w, h);
  }
  console.log(`Wrote ${pngs.length + 2} PNG files`);

  const ff = findFfmpeg();
  const ico = join(ROOT, "public", "favicon.ico");
  if (ff) ffmpeg(ff, ["-i", join(ICON_DIR, "favicon-32.png"), ico]);

  if (WANT_VIDEO) {
    if (!ff) {
      console.warn("ffmpeg not found (set FFMPEG=path/to/ffmpeg): skipped the video files.");
    } else {
      const FPS = 60;
      const pageUrl = pathToFileURL(join(BRAND_DIR, "animation.html")).href;
      const capture = async ({ query, w, h, seconds }) => {
        const dir = mkdtempSync(join(tmpdir(), "ig-frames-"));
        await browser.goto(`${pageUrl}?export=1&${query}`, w, h);
        const n = Math.round(seconds * FPS);
        for (let f = 0; f < n; f++) {
          await browser.send("Runtime.evaluate", { expression: `window.__seek(${(f * 1000) / FPS})` });
          await browser.shot(join(dir, `f${String(f).padStart(4, "0")}.png`), w, h);
        }
        return join(dir, "f%04d.png");
      };
      const out = (name) => join(VIDEO_DIR, name);
      const INTRO = 3.2; // the animation is about 2.1 s; the rest holds the finished logo

      for (const ink of ["white", "black"]) {
        const frames = await capture({ query: `mode=intro&ink=${ink}&bg=transparent`, w: 1080, h: 1080, seconds: INTRO });
        ffmpeg(ff, ["-framerate", String(FPS), "-i", frames, "-c:v", "libvpx-vp9", "-pix_fmt", "yuva420p", "-b:v", "0", "-crf", "24", "-auto-alt-ref", "0", out(`ignite-lab-intro-alpha-${ink}.webm`)]);
        ffmpeg(ff, ["-framerate", String(FPS), "-i", frames, "-c:v", "prores_ks", "-profile:v", "4444", "-pix_fmt", "yuva444p10le", "-alpha_bits", "8", "-vendor", "apl0", "-qscale:v", "9", out(`ignite-lab-intro-alpha-${ink}.mov`)]);
        rmSync(dirname(frames), { recursive: true, force: true });
      }
      for (const bg of ["dark", "light"]) {
        const ink = bg === "dark" ? "white" : "black";
        const frames = await capture({ query: `mode=intro&ink=${ink}&bg=${bg}`, w: 1920, h: 1080, seconds: INTRO });
        ffmpeg(ff, ["-framerate", String(FPS), "-i", frames, "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "16", "-preset", "slow", "-movflags", "+faststart", out(`ignite-lab-intro-${bg}-1080p.mp4`)]);
        rmSync(dirname(frames), { recursive: true, force: true });
      }
      {
        const frames = await capture({ query: "mode=loop&ink=white&bg=transparent", w: 512, h: 512, seconds: 1.8 });
        ffmpeg(ff, ["-framerate", String(FPS), "-i", frames, "-c:v", "libvpx-vp9", "-pix_fmt", "yuva420p", "-b:v", "0", "-crf", "26", "-auto-alt-ref", "0", out("ignite-lab-loading-loop-alpha-white.webm")]);
        rmSync(dirname(frames), { recursive: true, force: true });
      }
      for (const f of readdirSync(VIDEO_DIR)) {
        console.log(`  brand/video/${f}  ${(statSync(join(VIDEO_DIR, f)).size / 1024 / 1024).toFixed(2)} MB`);
      }
    }
  }
} finally {
  browser.close();
}
