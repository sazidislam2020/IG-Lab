// Ignite Lab logo geometry ("Spark Bot"): one source for the React logo,
// the loader, index.html's first-paint logo and scripts/build-brand.mjs.
// The mark sits on a 64 x 64 grid. Ink parts (head, antenna, eyes) follow the
// theme's text colour; the spark is always the brand orange.

export const BRAND = {
  accent: "#FF6B2B",
  accentDark: "#E85D1A",
  inkLight: "#18181B", // ink on light backgrounds
  inkDark: "#FAFAFA", // ink on dark backgrounds
  bgLight: "#FAFAFA",
  bgDark: "#09090B",
};

export const MARK = {
  viewBox: "0 0 64 64",
  stroke: 5,
  head: { x: 9.5, y: 24.5, width: 45, height: 33, rx: 11 },
  eyes: [
    { cx: 24, cy: 41, r: 4.5 },
    { cx: 40, cy: 41, r: 4.5 },
  ],
  antenna: { x1: 32, y1: 24, x2: 32, y2: 17.5 },
  // Four-point spark centred on (32, 10).
  spark: "M32 1C32.9 7.3 34.7 9.1 41 10C34.7 10.9 32.9 12.7 32 19C31.1 12.7 29.3 10.9 23 10C29.3 9.1 31.1 7.3 32 1Z",
  sparkCenter: [32, 10],
};

// Wordmark "IGNITE LAB" drawn as round-capped strokes (no font needed).
// Cap height 20, stroke 4.4; x positions are the letters' left edges.
export const WORDMARK = {
  width: 165,
  height: 20,
  stroke: 4.4,
  ignite: [
    [0, "M2.2 2.2V17.8"], // I
    [7.8, "M15.52 4.48A7.8 7.8 0 1 0 17.8 10H11"], // G
    [31.2, "M2.2 17.8V2.2L14.8 17.8V2.2"], // N
    [51.6, "M2.2 2.2V17.8"], // I
    [59.4, "M2.2 2.2H15.8M9 2.2V17.8"], // T
    [80.8, "M14.2 2.2H2.2V17.8H14.2M2.2 10H12.2"], // E
  ],
  lab: [
    [106.2, "M2.2 2.2V17.8H13.6"], // L
    [125.4, "M2.2 17.8L9.5 2.2L16.8 17.8M4.9 12H14.1"], // A
    [147.8, "M2.2 2.2H10A3.9 3.9 0 0 1 10 10H2.2V2.2M2.2 10H11A3.9 3.9 0 0 1 11 17.8H2.2V10"], // B
  ],
};

/** Paths of a word, each letter moved to its x position (for one <path d>). */
export function wordPath(letters) {
  return letters.map(([x, d]) => `<g transform="translate(${x} 0)"><path d="${d}"/></g>`).join("");
}

/**
 * Static mark as an SVG string.
 * ink: colour of head/antenna/eyes; accent: spark colour.
 */
export function markSVG({ ink = BRAND.inkLight, accent = BRAND.accent, size, extraRoot = "" } = {}) {
  const { head, eyes, antenna, spark, stroke } = MARK;
  const dims = size ? ` width="${size}" height="${size}"` : "";
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${MARK.viewBox}"${dims}${extraRoot}>` +
    `<rect x="${head.x}" y="${head.y}" width="${head.width}" height="${head.height}" rx="${head.rx}" fill="none" stroke="${ink}" stroke-width="${stroke}"/>` +
    `<line x1="${antenna.x1}" y1="${antenna.y1}" x2="${antenna.x2}" y2="${antenna.y2}" stroke="${ink}" stroke-width="${stroke}" stroke-linecap="round"/>` +
    eyes.map((e) => `<circle cx="${e.cx}" cy="${e.cy}" r="${e.r}" fill="${ink}"/>`).join("") +
    `<path d="${spark}" fill="${accent}"/>` +
    `</svg>`;
}
