// A tiny, safe spreadsheet formula evaluator for the /try data taste.
// Supports =SUM, AVERAGE, MAX, MIN, COUNT over one column range, and
// =COUNTIF(range, ">=80"). No eval: the formula is parsed with a pattern.

export const COLS = ["A", "B", "C", "D"]; // A name, B maths, C science, D english
export const FIRST_ROW = 2;

export const ROWS = [
  ["rahim", 78, 85, 72],
  ["nusrat", 92, 88, 95],
  ["tanvir", 65, 70, 58],
  ["ayesha", 88, 91, 84],
  ["farhan", 54, 62, 67],
  ["mim", 81, 79, 90],
  ["sakib", 73, 66, 75],
  ["tasnia", 95, 93, 88],
  ["arif", 60, 58, 64],
  ["jannat", 84, 80, 81],
];
export const LAST_ROW = FIRST_ROW + ROWS.length - 1;

export const FUNCS = ["SUM", "AVERAGE", "MAX", "MIN", "COUNT", "COUNTIF"];

const RE = /^=?\s*([A-Za-z]+)\s*\(\s*([A-Da-d])\s*(\d+)\s*:\s*([A-Da-d])\s*(\d+)\s*(?:[,;]\s*"?\s*(>=|<=|<>|>|<|=)?\s*(-?\d+(?:\.\d+)?)\s*"?\s*)?\)\s*$/;

/**
 * Returns { value, func, col, rows: [from, to] } or { error: key }.
 * Error keys map to try.data_err_* strings.
 */
export function evaluate(text) {
  const m = RE.exec(String(text || "").trim());
  if (!m) return { error: "shape" };
  const func = m[1].toUpperCase();
  if (!FUNCS.includes(func)) return { error: "func" };
  const c1 = m[2].toUpperCase(), c2 = m[4].toUpperCase();
  if (c1 !== c2) return { error: "one_col" };
  let r1 = Number(m[3]), r2 = Number(m[5]);
  if (r1 > r2) [r1, r2] = [r2, r1];
  if (r1 < FIRST_ROW || r2 > LAST_ROW) return { error: "rows" };
  const ci = COLS.indexOf(c1);
  const cells = ROWS.slice(r1 - FIRST_ROW, r2 - FIRST_ROW + 1).map((r) => r[ci]);
  const nums = cells.filter((v) => typeof v === "number");
  const hasCond = m[7] != null;
  if (func === "COUNTIF") {
    if (!hasCond) return { error: "cond" };
    const op = m[6] || "=", x = Number(m[7]);
    const test = { ">=": (v) => v >= x, "<=": (v) => v <= x, ">": (v) => v > x, "<": (v) => v < x, "=": (v) => v === x, "<>": (v) => v !== x }[op];
    return { value: nums.filter(test).length, func, col: c1, rows: [r1, r2] };
  }
  if (hasCond) return { error: "no_cond" };
  if (func === "COUNT") return { value: nums.length, func, col: c1, rows: [r1, r2] };
  if (!nums.length) return { error: "text" };
  const sum = nums.reduce((a, b) => a + b, 0);
  const value = { SUM: sum, AVERAGE: sum / nums.length, MAX: Math.max(...nums), MIN: Math.min(...nums) }[func];
  return { value: Math.round(value * 100) / 100, func, col: c1, rows: [r1, r2] };
}

export const QUESTIONS = [
  { id: "q1", start: "=SUM(B2:B11)", answer: 95 },
  { id: "q2", start: "=MAX(C2:C11)", answer: 77.2 },
  { id: "q3", start: "=COUNTIF(D2:D11, \">=90\")", answer: 5 },
];
