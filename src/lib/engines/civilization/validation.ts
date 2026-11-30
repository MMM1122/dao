/**
 * Browser-local CSV import & validation for historical observations.
 *
 * Accepted formats:
 *  1. LONG schema (HistoricalObservation): entityId, entityName, year, variable, value, unit, sourceId
 *     [, lowerBound, upperBound, notes]
 *  2. WIDE grapher-style export (e.g. an Our World in Data chart download):
 *     Entity, Code, Year, <indicator 1>[, <indicator 2> …] → converted to long form;
 *     unit = "unspecified" and sourceId = the file name, both editable by the user afterwards.
 * Empty values become null (missing) — never zero, never invented.
 * Nothing is uploaded: parsing happens entirely in the browser.
 */
import type { HistoricalObservation } from "./types";

export const MAX_ROWS = 100_000;

export function parseCSV(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let f = "";
  let q = false;
  const s = text.replace(/^﻿/, "");
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (q) {
      if (c === '"') { if (s[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += c;
    } else if (c === '"') q = true;
    else if (c === ",") { row.push(f); f = ""; }
    else if (c === "\n" || c === "\r") {
      if (c === "\r" && s[i + 1] === "\n") i++;
      row.push(f); f = "";
      if (row.some((x) => x.trim() !== "")) rows.push(row);
      row = [];
    } else f += c;
  }
  row.push(f);
  if (row.some((x) => x.trim() !== "")) rows.push(row);
  return rows;
}

export interface ImportResult {
  format: "long" | "wide" | "unknown";
  observations: HistoricalObservation[];
  errors: string[];
  warnings: string[];
  rowsRead: number;
}

const LONG_REQUIRED = ["entityId", "entityName", "year", "variable", "value", "unit", "sourceId"];

function num(raw: string): number | null | "invalid" {
  const t = raw.trim();
  if (t === "" || /^(na|nan|null|n\/a)$/i.test(t)) return null;
  const v = Number(t);
  return Number.isFinite(v) ? v : "invalid";
}

export function importCSV(text: string, fileName = "imported.csv"): ImportResult {
  const rows = parseCSV(text);
  const errors: string[] = [];
  const warnings: string[] = [];
  if (rows.length < 2) return { format: "unknown", observations: [], errors: ["file has no data rows"], warnings, rowsRead: 0 };
  if (rows.length - 1 > MAX_ROWS) return { format: "unknown", observations: [], errors: [`too many rows (${rows.length - 1}); limit is ${MAX_ROWS}`], warnings, rowsRead: 0 };
  const header = rows[0].map((h) => h.trim());
  const lower = header.map((h) => h.toLowerCase());
  const idx = (name: string) => lower.indexOf(name.toLowerCase());
  const obs: HistoricalObservation[] = [];
  const err = (m: string) => { if (errors.length < 30) errors.push(m); };

  if (LONG_REQUIRED.every((c) => idx(c) >= 0)) {
    const lb = idx("lowerBound"), ub = idx("upperBound"), nt = idx("notes");
    rows.slice(1).forEach((r, k) => {
      const line = k + 2;
      const year = num(r[idx("year")] ?? "");
      if (year === null || year === "invalid" || !Number.isInteger(year)) { err(`line ${line}: year must be an integer`); return; }
      const value = num(r[idx("value")] ?? "");
      if (value === "invalid") { err(`line ${line}: value is not numeric`); return; }
      const entityId = (r[idx("entityId")] ?? "").trim();
      const variable = (r[idx("variable")] ?? "").trim();
      if (!entityId || !variable) { err(`line ${line}: entityId and variable are required`); return; }
      const o: HistoricalObservation = { entityId, entityName: (r[idx("entityName")] ?? "").trim() || entityId, year, variable, value, unit: (r[idx("unit")] ?? "").trim() || "unspecified", sourceId: (r[idx("sourceId")] ?? "").trim() || fileName };
      if (lb >= 0) { const v = num(r[lb] ?? ""); if (typeof v === "number") o.lowerBound = v; }
      if (ub >= 0) { const v = num(r[ub] ?? ""); if (typeof v === "number") o.upperBound = v; }
      if (nt >= 0 && r[nt]?.trim()) o.notes = r[nt].trim();
      if (o.value !== null && ((o.lowerBound !== undefined && o.value < o.lowerBound) || (o.upperBound !== undefined && o.value > o.upperBound))) warnings.push(`line ${line}: value outside its stated bounds`);
      obs.push(o);
    });
    return finish("long");
  }
  const ie = idx("entity"), iy = idx("year");
  if (ie >= 0 && iy >= 0) {
    const ic = idx("code");
    const valueCols = header.map((h, i) => i).filter((i) => i !== ie && i !== iy && i !== ic);
    if (!valueCols.length) return { format: "wide", observations: [], errors: ["no indicator columns found"], warnings, rowsRead: rows.length - 1 };
    rows.slice(1).forEach((r, k) => {
      const line = k + 2;
      const year = num(r[iy] ?? "");
      if (year === null || year === "invalid" || !Number.isInteger(year)) { err(`line ${line}: Year must be an integer`); return; }
      const name = (r[ie] ?? "").trim();
      if (!name) { err(`line ${line}: Entity is required`); return; }
      const id = (ic >= 0 ? r[ic]?.trim() : "") || name;
      for (const c of valueCols) {
        const v = num(r[c] ?? "");
        if (v === "invalid") { err(`line ${line}: "${header[c]}" is not numeric`); continue; }
        obs.push({ entityId: id, entityName: name, year, variable: header[c], value: v, unit: "unspecified", sourceId: fileName });
      }
    });
    warnings.push("wide format: units are not stated in the file — set them before comparing variables");
    return finish("wide");
  }
  return { format: "unknown", observations: [], errors: [`unrecognized header. Expected long schema (${LONG_REQUIRED.join(", ")}) or Entity, Year, <indicators>`], warnings, rowsRead: rows.length - 1 };

  function finish(format: "long" | "wide"): ImportResult {
    const seen = new Set<string>();
    let dup = 0;
    for (const o of obs) { const k = `${o.entityId}|${o.variable}|${o.year}`; if (seen.has(k)) dup++; seen.add(k); }
    if (dup) warnings.push(`${dup} duplicate entity/variable/year rows (the first is used in series views)`);
    return { format, observations: obs, errors, warnings, rowsRead: rows.length - 1 };
  }
}

export interface SeriesPoint { year: number; value: number | null; lower?: number; upper?: number; interpolated: boolean }

/** Sorted series for one entity & variable; duplicate years keep the first observation. */
export function extractSeries(obs: readonly HistoricalObservation[], entityId: string, variable: string): SeriesPoint[] {
  const m = new Map<number, SeriesPoint>();
  for (const o of obs) if (o.entityId === entityId && o.variable === variable && !m.has(o.year)) m.set(o.year, { year: o.year, value: o.value, lower: o.lowerBound, upper: o.upperBound, interpolated: false });
  return [...m.values()].sort((a, b) => a.year - b.year);
}

/**
 * OPTIONAL linear interpolation for display only: fills interior nulls between two observed
 * points, marked interpolated = true. Statistics must use observed points only.
 */
export function interpolate(points: readonly SeriesPoint[]): SeriesPoint[] {
  const out = points.map((p) => ({ ...p }));
  for (let i = 0; i < out.length; i++) {
    if (out[i].value !== null) continue;
    let a = i - 1; while (a >= 0 && (out[a].value === null || out[a].interpolated)) a--;
    let b = i + 1; while (b < out.length && out[b].value === null) b++;
    if (a < 0 || b >= out.length) continue;
    const va = out[a].value as number, vb = out[b].value as number;
    out[i] = { ...out[i], value: va + ((vb - va) * (out[i].year - out[a].year)) / (out[b].year - out[a].year), interpolated: true };
  }
  return out;
}

export function qualitySummary(points: readonly SeriesPoint[]) {
  const observed = points.filter((p) => p.value !== null && !p.interpolated);
  const years = points.map((p) => p.year);
  const gaps = years.slice(1).map((y, i) => y - years[i]);
  return {
    total: points.length,
    observed: observed.length,
    missing: points.filter((p) => p.value === null).length,
    withBounds: observed.filter((p) => p.lower !== undefined || p.upper !== undefined).length,
    firstYear: years[0] ?? null,
    lastYear: years[years.length - 1] ?? null,
    regular: gaps.every((g) => g === gaps[0]),
    minGap: gaps.length ? Math.min(...gaps) : null,
    maxGap: gaps.length ? Math.max(...gaps) : null,
  };
}

/** Clearly fictional demonstration data generated from a seeded process (sourceId "synthetic-demo"). */
export function syntheticDemoCSV(): string {
  const lines = ["entityId,entityName,year,variable,value,unit,sourceId,lowerBound,upperBound,notes"];
  let s = 12345;
  const rnd = () => ((s = (s * 1103515245 + 12345) % 2147483648) / 2147483648);
  for (const [id, name, ph, tr] of [["SYN-A", "Synthetic Society A", 0, 0.004], ["SYN-B", "Synthetic Society B", 1.3, 0.002]] as const) {
    for (let y = 1500; y <= 1900; y += y < 1700 ? 10 : 5) {
      const v = 0.3 + tr * (y - 1500) / 1 * 0.25 + 0.12 * Math.sin((2 * Math.PI * (y - 1500)) / 80 + ph) + 0.03 * (rnd() - 0.5);
      const missing = rnd() < 0.08;
      lines.push(`${id},${name},${y},complexity_index,${missing ? "" : v.toFixed(4)},index (synthetic),synthetic-demo,${missing ? "" : (v - 0.05).toFixed(4)},${missing ? "" : (v + 0.05).toFixed(4)},${missing ? "deliberately missing" : "SYNTHETIC — not a historical observation"}`);
      const p = 0.2 + 0.3 * (y - 1500) / 400 + 0.08 * Math.cos((2 * Math.PI * (y - 1500)) / 80 + ph) + 0.03 * (rnd() - 0.5);
      lines.push(`${id},${name},${y},resource_pressure,${p.toFixed(4)},index (synthetic),synthetic-demo,,,SYNTHETIC — not a historical observation`);
    }
  }
  return lines.join("\n");
}
