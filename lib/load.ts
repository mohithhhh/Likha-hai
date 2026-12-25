import fs from "node:fs";
import type { Paper } from "./check.ts";

/** Loads a prepared sample paper from disk. Used by the scripts and tests. */
export function loadPaper(name: string): Paper {
  return JSON.parse(fs.readFileSync(new URL(`../samples/policies/${name}.json`, import.meta.url), "utf8")) as Paper;
}
