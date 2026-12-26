import fs from "node:fs";
import type { Paper } from "./check.ts";

const FOLDERS = ["../samples/policies/", "../evals/policies/"];

/** Loads a prepared paper from disk: a sample, or one used only for testing. */
export function loadPaper(name: string): Paper {
  const file = FOLDERS.map((folder) => new URL(`${folder}${name}.json`, import.meta.url)).find((url) => fs.existsSync(url));
  if (!file) throw new Error(`No prepared paper called ${name}.`);
  return JSON.parse(fs.readFileSync(file, "utf8")) as Paper;
}
