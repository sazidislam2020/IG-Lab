// Makes public/og-image.png (1200 x 630), the link preview for Facebook,
// WhatsApp, X and LinkedIn: the real Robot Lab arm (rendered with the same
// three.js scene as the landing page), the logo and the headline.
//
//   node scripts/make-og-image.mjs                 -> public/og-image.png
//   node scripts/make-og-image.mjs --out x.png     -> somewhere else
//   node scripts/make-og-image.mjs --robot-only --size 600x600 --light --out x.png
//                                                  -> just the robot (for checking the scene)
//
// How: a tiny local web server serves this repo (src/ and node_modules/three)
// plus one generated page; headless Chrome or Edge takes the screenshot.
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const args = process.argv.slice(2);
const arg = (name, def) => {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : def;
};
const robotOnly = args.includes("--robot-only");
const light = args.includes("--light");
const [W, H] = (arg("--size", "1200x630")).split("x").map(Number);
const OUT = path.resolve(ROOT, arg("--out", "public/og-image.png"));

const BROWSERS = [
  "C:/Program Files/Google/Chrome/Application/chrome.exe",
  "C:/Program Files (x86)/Google/Chrome/Application/chrome.exe",
  "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
  "C:/Program Files/Microsoft/Edge/Application/msedge.exe",
  "/usr/bin/google-chrome",
  "/usr/bin/chromium",
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
];
const browser = process.env.CHROME || BROWSERS.find((p) => fs.existsSync(p));
if (!browser) {
  console.error("No Chrome or Edge found. Set CHROME=/path/to/chrome.");
  process.exit(1);
}

const IMPORT_MAP = {
  imports: {
    three: "/node_modules/three/build/three.module.js",
    "three/examples/jsm/": "/node_modules/three/examples/jsm/",
  },
};

const sceneScript = () => `
  import { createRobotScene } from "/src/components/landing/robotScene.js";
  const el = document.getElementById("robot");
  const s = createRobotScene(el, { dark: ${!light}, still: true, preserveDrawingBuffer: true, maxDpr: 1 });
  window.__scene = s;
`;

function robotPage() {
  return `<!doctype html><html><head><meta charset="utf-8">
<script type="importmap">${JSON.stringify(IMPORT_MAP)}</script>
<style>html,body{margin:0;width:${W}px;height:${H}px;background:${light ? "#FAFAFA" : "#09090B"};overflow:hidden}
#robot{width:${W}px;height:${H}px}</style></head>
<body><div id="robot"></div><script type="module">${sceneScript()}</script></body></html>`;
}

async function ogPage() {
  const { MARK } = await import(new URL("../src/components/brand/logoParts.js", import.meta.url));
  const { head, eyes, antenna, spark, stroke } = MARK;
  const logo = `<svg width="56" height="56" viewBox="${MARK.viewBox}" aria-hidden="true" style="color:#FAFAFA;overflow:visible">
    <rect x="${head.x}" y="${head.y}" width="${head.width}" height="${head.height}" rx="${head.rx}" fill="none" stroke="currentColor" stroke-width="${stroke}"/>
    <line x1="${antenna.x1}" y1="${antenna.y1}" x2="${antenna.x2}" y2="${antenna.y2}" stroke="currentColor" stroke-width="${stroke}" stroke-linecap="round"/>
    ${eyes.map((e) => `<circle cx="${e.cx}" cy="${e.cy}" r="${e.r}" fill="currentColor"/>`).join("")}
    <path d="${spark}" fill="#FF6B2B"/></svg>`;
  return `<!doctype html><html><head><meta charset="utf-8">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@500;700&family=Inter:wght@400;500;600&display=block" rel="stylesheet">
<script type="importmap">${JSON.stringify(IMPORT_MAP)}</script>
<style>
  html,body{margin:0;width:1200px;height:630px;overflow:hidden;background:#09090B;color:#FAFAFA;font-family:Inter,system-ui,sans-serif}
  .bg{position:absolute;inset:0;background:
    radial-gradient(ellipse 55% 70% at 78% 55%, rgba(255,107,43,.20), transparent 65%),
    radial-gradient(ellipse 40% 50% at 95% 10%, rgba(34,211,238,.10), transparent 60%),
    linear-gradient(180deg,#0d0d10,#09090B)}
  .grid{position:absolute;inset:0;background-image:linear-gradient(rgba(255,255,255,.035) 1px,transparent 1px),linear-gradient(90deg,rgba(255,255,255,.035) 1px,transparent 1px);background-size:48px 48px;
    -webkit-mask-image:radial-gradient(ellipse 70% 80% at 70% 50%,#000,transparent)}
  #robot{position:absolute;right:0;top:0;width:620px;height:630px}
  .text{position:absolute;left:72px;top:64px;width:560px}
  .brand{display:flex;align-items:center;gap:16px;font-family:'Space Grotesk',sans-serif;font-weight:700;font-size:30px;letter-spacing:-.02em}
  h1{font-family:'Space Grotesk',sans-serif;font-weight:700;font-size:64px;line-height:1.02;letter-spacing:-.035em;margin:56px 0 22px}
  h1 span{color:#FF6B2B}
  p{font-size:24px;line-height:1.4;color:#C4C4CC;margin:0 0 34px}
  .chips{display:flex;flex-wrap:wrap;gap:10px}
  .chip{font-size:18px;font-weight:600;padding:9px 16px;border-radius:999px;border:1.5px solid #3F3F46;color:#FAFAFA;background:rgba(24,24,27,.8)}
  .chip.o{background:#FF6B2B;border-color:#FF6B2B;color:#18181B}
</style></head><body>
<div class="bg"></div><div class="grid"></div>
<div id="robot"></div>
<div class="text">
  <div class="brand">${logo}Ignite Lab</div>
  <h1>Learn robotics, coding and data <span>by doing it.</span></h1>
  <p>Robot Lab, Code Lab and Data Lab in your browser, for students in Bangladesh.</p>
  <div class="chips"><span class="chip o">7-day free trial</span><span class="chip">Pay by bKash</span><span class="chip">English · বাংলা</span></div>
</div>
<script type="module">${sceneScript()}
await document.fonts.ready;</script>
</body></html>`;
}

const TYPES = { ".js": "text/javascript", ".mjs": "text/javascript", ".html": "text/html", ".json": "application/json" };

const page = robotOnly ? robotPage() : await ogPage();
const server = http.createServer((req, res) => {
  const url = decodeURIComponent(new URL(req.url, "http://x").pathname);
  if (url === "/page.html") {
    res.writeHead(200, { "content-type": "text/html; charset=utf-8" });
    return res.end(page);
  }
  // Only src/ and node_modules/three are served.
  if (!url.startsWith("/src/") && !url.startsWith("/node_modules/three/")) {
    res.writeHead(404);
    return res.end();
  }
  const file = path.join(ROOT, url);
  if (!file.startsWith(ROOT) || !fs.existsSync(file)) {
    res.writeHead(404);
    return res.end();
  }
  res.writeHead(200, { "content-type": (TYPES[path.extname(file)] || "application/octet-stream") + "; charset=utf-8" });
  fs.createReadStream(file).pipe(res);
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const port = server.address().port;

const tmpProfile = fs.mkdtempSync(path.join((await import("node:os")).tmpdir(), "og-chrome-"));
fs.mkdirSync(path.dirname(OUT), { recursive: true });
const chromeArgs = [
  "--headless=new",
  "--disable-gpu-sandbox",
  "--use-angle=swiftshader",
  "--enable-unsafe-swiftshader",
  "--hide-scrollbars",
  "--force-device-scale-factor=1",
  "--no-first-run",
  "--no-default-browser-check",
  `--user-data-dir=${tmpProfile}`,
  `--window-size=${W},${H}`,
  "--virtual-time-budget=8000",
  `--screenshot=${OUT}`,
  `http://127.0.0.1:${port}/page.html`,
];
const code = await new Promise((resolve) => {
  const p = spawn(browser, chromeArgs, { stdio: ["ignore", "pipe", "pipe"] });
  p.stderr.on("data", () => {});
  p.on("exit", resolve);
});
server.close();
try { fs.rmSync(tmpProfile, { recursive: true, force: true }); } catch { /* still locked */ }

if (code !== 0 || !fs.existsSync(OUT)) {
  console.error("Screenshot failed (exit " + code + ")");
  process.exit(1);
}
// Check the PNG size from its IHDR chunk.
const buf = fs.readFileSync(OUT);
const w = buf.readUInt32BE(16), h = buf.readUInt32BE(20);
console.log(`${path.relative(ROOT, OUT)}: ${w} x ${h}, ${(buf.length / 1024).toFixed(0)} KB`);
if (w !== W || h !== H) {
  console.error(`Expected ${W} x ${H}`);
  process.exit(1);
}
