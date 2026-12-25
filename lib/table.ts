// Turns a table from Document AI into one readable line per row, with its column headings.
import { plain } from "./text.ts";

type Cell = { text: string; header: boolean; lines: number };
export type Row = { text: string; heading: boolean; slice: [number, number] };

const span = (attributes: string, name: string) => Math.min(50, Math.max(1, Number(new RegExp(`${name}="?(\\d+)`, "i").exec(attributes)?.[1] ?? 1)));

/** Lays the cells out on a grid, so a heading that covers three columns is known to all three. */
function gridOf(html: string): (Cell | undefined)[][] {
  const grid: (Cell | undefined)[][] = [];
  const rows = [...html.matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/gi)];
  rows.forEach(() => grid.push([]));
  rows.forEach((row, y) => {
    let x = 0;
    for (const [, tag, attributes, inner] of row[1].matchAll(/<(t[dh])([^>]*)>([\s\S]*?)<\/t[dh]>/gi)) {
      while (grid[y][x]) x++;
      const cell = { text: plain(inner), header: tag.toLowerCase() === "th", lines: inner.split(/<br\s*\/?>|\n/i).length };
      const [wide, tall] = [span(attributes, "colspan"), span(attributes, "rowspan")];
      for (let dy = 0; dy < tall && y + dy < grid.length; dy++) for (let dx = 0; dx < wide; dx++) grid[y + dy][x + dx] = cell;
      x += wide;
    }
  });
  return grid;
}

const unique = <T,>(items: T[]) => [...new Set(items)];

export function rowsOf(html: string): Row[] {
  const grid = gridOf(html);
  const cellsOf = (row: (Cell | undefined)[]) => unique(row.filter((cell): cell is Cell => Boolean(cell)));
  const columns = Math.max(0, ...grid.map((row) => row.length));

  let headings = grid.findIndex((row) => cellsOf(row).some((cell) => !cell.header));
  if (headings < 0) headings = grid.length;
  // Some tables have no marked heading. A first row without any numbers above three or more columns is one.
  if (headings === 0 && columns >= 3 && grid.length > 1 && grid[0].length === columns && !cellsOf(grid[0]).some((cell) => /\d/.test(cell.text) || !cell.text)) headings = 1;

  // A title across the whole table is not the heading of any one column.
  const isTitle = (row: (Cell | undefined)[]) => columns > 1 && row.length === columns && cellsOf(row).length === 1;
  const headingOf = (x: number) => unique(grid.slice(0, headings).filter((row) => !isTitle(row)).map((row) => row[x]?.text).filter(Boolean)).join(", ");
  // Rows are not equally tall: one with three lines of text takes about three times the space.
  const heights = grid.map((row) => Math.max(1, ...cellsOf(row).map((cell) => cell.lines / Math.max(1, grid.filter((other) => other.includes(cell)).length))));
  const total = heights.reduce((sum, height) => sum + height, 0);

  let top = 0;
  return grid.map((row, y) => {
    const slice: [number, number] = [top / total, (top + heights[y]) / total];
    top += heights[y];
    const cells = cellsOf(row).filter((cell) => cell.text);
    const heading = y < headings;
    const labelled = !heading && headings > 0 && columns >= 3;
    const text = labelled
      ? cells.map((cell) => [headingOf(row.indexOf(cell)), cell.text].filter(Boolean).join(": ")).join("; ")
      : cells.map((cell) => cell.text).join(": ");
    return { text, heading, slice };
  });
}
