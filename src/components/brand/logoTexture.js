// The Ignite Lab logo drawn on a canvas, for 3D models (the drone's body, the robot arm's links).
// Same shapes as the SVG logo (logoParts.js): the horizontal lockup, mark then "IGNITE LAB".
import { BRAND, MARK, WORDMARK } from "./logoParts.js";

export const LOCKUP = { w: 214.5, h: 46 }; // the horizontal lockup's viewBox

/** Draw the lockup with its top-left corner at (0, 0), `h` pixels high. */
function drawLockup(x, h, ink, accent) {
  const s = h / LOCKUP.h;
  const base = x.getTransform();
  // mark: translate(-5.25 0) scale(0.75)
  x.translate(-5.25 * s, 0);
  x.scale(0.75 * s, 0.75 * s);
  const { head, eyes, antenna, spark, stroke } = MARK;
  x.lineWidth = stroke;
  x.strokeStyle = ink;
  x.fillStyle = ink;
  x.lineCap = "round";
  x.lineJoin = "round";
  x.beginPath();
  x.roundRect(head.x, head.y, head.width, head.height, head.rx);
  x.stroke();
  x.beginPath();
  x.moveTo(antenna.x1, antenna.y1);
  x.lineTo(antenna.x2, antenna.y2);
  x.stroke();
  for (const e of eyes) {
    x.beginPath();
    x.arc(e.cx, e.cy, e.r, 0, Math.PI * 2);
    x.fill();
  }
  x.fillStyle = accent;
  x.fill(new Path2D(spark));
  x.setTransform(base);
  // wordmark: translate(49.5 20.75)
  x.translate(49.5 * s, 20.75 * s);
  x.scale(s, s);
  x.lineWidth = WORDMARK.stroke;
  const word = (letters, color) => {
    x.strokeStyle = color;
    for (const [dx, d] of letters) {
      x.save();
      x.translate(dx, 0);
      x.stroke(new Path2D(d));
      x.restore();
    }
  };
  word(WORDMARK.ignite, ink);
  word(WORDMARK.lab, accent);
  x.setTransform(base);
}

/**
 * A canvas with the logo on a transparent (or `bg`) background.
 * ink: colour of the robot and "IGNITE"; turn: draw it turned 90 degrees (reads along the canvas height).
 */
export function logoCanvas({ ink = BRAND.inkLight, accent = BRAND.accent, bg = null, height = 120, pad = 0.18, turn = false } = {}) {
  const lh = height;
  const lw = (lh * LOCKUP.w) / LOCKUP.h;
  const p = lh * pad;
  const cw = Math.ceil(lw + p * 2), ch = Math.ceil(lh + p * 2);
  const c = document.createElement("canvas");
  c.width = turn ? ch : cw;
  c.height = turn ? cw : ch;
  const x = c.getContext("2d");
  if (bg) {
    x.fillStyle = bg;
    x.fillRect(0, 0, c.width, c.height);
  }
  if (turn) {
    // reads bottom to top
    x.translate(0, c.height);
    x.rotate(-Math.PI / 2);
  }
  x.translate(p, p);
  drawLockup(x, lh, ink, accent);
  return c;
}

/** Aspect (width / height) of logoCanvas's picture, unturned. */
export function logoAspect(pad = 0.18) {
  const lw = LOCKUP.w / LOCKUP.h;
  return (lw + pad * 2) / (1 + pad * 2);
}
