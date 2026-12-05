// Writes the logo intro as Lottie JSON (brand/video/ignite-lab-intro-*.json):
// the mark only, 512 x 512, 60 fps, same timing as src/components/brand/logo.css.
//   node scripts/build-lottie.mjs

import { writeFileSync, mkdirSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { BRAND, MARK } from "../src/components/brand/logoParts.js";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const OUT = join(ROOT, "brand", "video");
mkdirSync(OUT, { recursive: true });

const FPS = 60;
const f = (s) => Math.round(s * FPS); // seconds -> frame
const END = f(3.2);
const K = 8; // 64-unit grid -> 512 px
const rgba = (hex) => [1, 3, 5].map((i) => +(parseInt(hex.slice(i, i + 2), 16) / 255).toFixed(4)).concat(1);

const ease = (ox, oy, ix, iy) => ({ o: { x: [ox], y: [oy] }, i: { x: [ix], y: [iy] } });
const EASE_DRAW = ease(0.6, 0, 0.2, 1);
const EASE_POP = ease(0.3, 1.6, 0.5, 1);
const EASE_OUT = ease(0, 0, 0.58, 1);
const EASE_IO = ease(0.42, 0, 0.58, 1);

// Animated property from [frame, value, easing-to-next?] steps.
function anim(steps) {
  return {
    a: 1,
    k: steps.map(([t, v, e], n) => {
      const key = { t, s: Array.isArray(v) ? v : [v] };
      if (n < steps.length - 1) {
        const ez = e || EASE_IO;
        const dim = key.s.length;
        key.o = { x: Array(dim).fill(ez.o.x[0]), y: Array(dim).fill(ez.o.y[0]) };
        key.i = { x: Array(dim).fill(ez.i.x[0]), y: Array(dim).fill(ez.i.y[0]) };
      }
      return key;
    }),
  };
}
const still = (v) => ({ a: 0, k: v });

const groupTransform = (extra = {}) => ({
  ty: "tr", p: still([0, 0]), a: still([0, 0]), s: still([100, 100]), r: still(0), o: still(100), sk: still(0), sa: still(0), ...extra,
});
const stroke = (color, w, cap = 2) => ({ ty: "st", c: still(color), o: still(100), w: still(w), lc: cap, lj: 2, ml: 4 });
const fill = (color) => ({ ty: "fl", c: still(color), o: still(100), r: 1 });
const trimEnd = (steps, startSteps) => ({ ty: "tm", s: startSteps ? anim(startSteps) : still(0), e: anim(steps), o: still(0), m: 1 });

function layer(ind, nm, shapes, ks = {}) {
  return {
    ddd: 0, ind, ty: 4, nm, sr: 1, ip: 0, op: END, st: 0, bm: 0,
    ks: {
      o: still(100), r: still(0), p: still([0, 0, 0]), a: still([0, 0, 0]), s: still([K * 100, K * 100, 100]),
      ...ks,
    },
    shapes,
  };
}

function build(inkHex) {
  const ink = rgba(inkHex);
  const accent = rgba(BRAND.accent);
  const { head, eyes, antenna } = MARK;

  const headLayer = layer(5, "Head", [{
    ty: "gr", nm: "head", it: [
      { ty: "rc", d: 1, p: still([head.x + head.width / 2, head.y + head.height / 2]), s: still([head.width, head.height]), r: still(head.rx) },
      trimEnd([[0, 0, EASE_DRAW], [f(0.75), 100]]),
      stroke(ink, MARK.stroke),
      groupTransform(),
    ],
  }]);

  const antennaLayer = layer(4, "Antenna", [{
    ty: "gr", nm: "antenna", it: [
      { ty: "sh", ks: still({ c: false, v: [[antenna.x1, antenna.y1], [antenna.x2, antenna.y2]], i: [[0, 0], [0, 0]], o: [[0, 0], [0, 0]] }) },
      trimEnd([[f(0.6), 0, EASE_OUT], [f(0.85), 100]]),
      stroke(ink, MARK.stroke, 2),
      groupTransform(),
    ],
  }]);

  const eyesLayer = layer(3, "Eyes", eyes.map((e, n) => ({
    ty: "gr", nm: `eye ${n + 1}`, it: [
      { ty: "el", d: 1, p: still([0, 0]), s: still([e.r * 2, e.r * 2]) },
      fill(ink),
      groupTransform({
        p: still([e.cx, e.cy]),
        s: anim([
          [f(1.15), [100, 0], EASE_OUT], [f(1.45), [100, 100]],
          [f(1.75), [100, 100]], [f(1.86), [100, 10]], [f(1.97), [100, 100]],
        ]),
      }),
    ],
  })));

  const rays = [[1, 1], [-1, 1], [1, -1], [-1, -1]].map(([dx, dy], n) => ({
    ty: "gr", nm: `ray ${n + 1}`, it: [
      { ty: "sh", ks: still({ c: false, v: [[32 + dx * 8, 10 + dy * 8], [32 + dx * 13, 10 + dy * 13]], i: [[0, 0], [0, 0]], o: [[0, 0], [0, 0]] }) },
      trimEnd([[f(1.05), 0, EASE_OUT], [f(1.3), 100]], [[f(1.13), 0, EASE_OUT], [f(1.55), 100]]),
      stroke(accent, 2.6, 2),
      groupTransform(),
    ],
  }));
  const raysLayer = layer(2, "Rays", rays, { o: anim([[f(1.05), 100, EASE_OUT], [f(1.55), 0]]) });

  // Spark: vertices with in/out tangents (relative), from MARK.spark.
  const sparkShape = {
    c: true,
    v: [[32, 1], [41, 10], [32, 19], [23, 10]],
    o: [[0.9, 6.3], [-6.3, 0.9], [-0.9, -6.3], [6.3, -0.9]],
    i: [[-0.9, 6.3], [-6.3, -0.9], [0.9, -6.3], [6.3, 0.9]],
  };
  const [scx, scy] = MARK.sparkCenter;
  const sparkLayer = layer(1, "Spark", [{
    ty: "gr", nm: "spark", it: [{ ty: "sh", ks: still(sparkShape) }, fill(accent), groupTransform()],
  }], {
    a: still([scx, scy, 0]),
    p: still([scx * K, scy * K, 0]),
    s: anim([[f(0.8), [0, 0, 100], EASE_POP], [f(1.35), [K * 100, K * 100, 100]]]),
    r: anim([[f(0.8), -120, EASE_POP], [f(1.35), 0]]),
  });

  return {
    v: "5.7.4", fr: FPS, ip: 0, op: END, w: 512, h: 512, nm: "Ignite Lab logo intro", ddd: 0, assets: [],
    layers: [sparkLayer, raysLayer, eyesLayer, antennaLayer, headLayer],
  };
}

for (const [name, ink] of [["on-dark", BRAND.inkDark], ["on-light", BRAND.inkLight]]) {
  const file = join(OUT, `ignite-lab-intro-${name}.json`);
  writeFileSync(file, JSON.stringify(build(ink)));
  console.log("Wrote", file);
}
