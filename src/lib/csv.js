// CSV export helpers.
//
//   const csv = toCSV(rows, [
//     { key: "name", label: "Student" },
//     { label: "Points", value: (r) => r.points },
//   ]);
//   downloadCSV("students.csv", csv);
//
// Cells are quoted when needed, and cells that start with = + - @ (or a tab
// or carriage return) get a leading apostrophe so Excel and Sheets don't run
// them as formulas. A UTF-8 BOM is added so Excel shows Bangla correctly.

const BOM = "﻿";

function cell(v) {
  if (v === null || v === undefined) return "";
  let s = v instanceof Date ? v.toISOString() : String(v);
  // Real numbers (e.g. -5 points) stay numbers; text gets the guard.
  if (typeof v !== "number" && /^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  if (/[",\r\n]/.test(s)) s = `"${s.replace(/"/g, '""')}"`;
  return s;
}

/**
 * rows: array of objects. columns: [{ key?, label, value?(row) }].
 * Returns the CSV text (with a BOM, CRLF line ends).
 */
export function toCSV(rows, columns) {
  const head = columns.map((c) => cell(c.label ?? c.key)).join(",");
  const body = (rows || []).map((r) =>
    columns.map((c) => cell(typeof c.value === "function" ? c.value(r) : r?.[c.key])).join(",")
  );
  return BOM + [head, ...body].join("\r\n") + "\r\n";
}

/** Saves the CSV text as a file through a temporary download link. */
export function downloadCSV(filename, csv) {
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename.endsWith(".csv") ? filename : `${filename}.csv`;
  a.style.display = "none";
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** "class-6a-progress-2026-12-05.csv" from any text. */
export function csvName(base) {
  const day = new Date().toISOString().slice(0, 10);
  const slug = String(base || "export")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60) || "export";
  return `${slug}-${day}.csv`;
}
