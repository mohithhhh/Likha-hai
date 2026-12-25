// A visitor's own paper lives only in their browser. It comes back with every check, so its shape is checked here.
import type { Paper } from "./check.ts";
import { keepProven, type Facts } from "./facts.ts";
import { numbered, type Line } from "./paper.ts";

const MOST_LINES = 3000;
const LONGEST = 6000;
const share = (value: unknown): value is number => typeof value === "number" && value >= -0.05 && value <= 1.05;

export function linesFrom(value: unknown): Omit<Line, "id">[] | null {
  if (!Array.isArray(value) || value.length === 0 || value.length > MOST_LINES) return null;
  const lines: Omit<Line, "id">[] = [];
  for (const item of value as Partial<Line>[]) {
    if (!item || typeof item.text !== "string" || !item.text || item.text.length > LONGEST) return null;
    if (!Number.isInteger(item.page) || item.page! < 1 || item.page! > 50) return null;
    if (!Array.isArray(item.box) || !(item.box.length === 0 || item.box.length === 4) || !item.box.every(share)) return null;
    const { row } = item;
    if (row && !(Number.isInteger(row.index) && Number.isInteger(row.count) && row.count > 0 && (!row.slice || (row.slice.length === 2 && row.slice.every(share))))) return null;
    lines.push({
      page: item.page!, text: item.text, box: item.box,
      ...(row && { row: { index: row.index, count: row.count, ...(row.slice && { slice: row.slice }) } }),
      ...(item.heading === true && { heading: true }),
    });
  }
  return lines;
}

export function paperFrom(json: string): Paper | null {
  try {
    const value = JSON.parse(json) as { lines?: unknown; facts?: Partial<Facts> };
    const found = linesFrom(value.lines);
    if (!found) return null;
    const lines = numbered(found);
    const numbers = Array.isArray(value.facts?.numbers) ? value.facts.numbers.slice(0, 200) : [];
    return { name: "own", lines, facts: keepProven({ numbers, frequency: value.facts?.frequency ?? null }, lines) };
  } catch {
    return null;
  }
}
