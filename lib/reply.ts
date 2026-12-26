// What the server sends to the screen. Kept small, and shared by the live and saved answers.
import type { Result } from "./check.ts";
import type { Words } from "./lang/shape.ts";
import type { Kind, Verdict } from "./verdict.ts";

type About = keyof Words["about"];

export type Reply = {
  said: string;
  kind: Kind;
  unsure: boolean;
  answer: string;
  line: { id: string; page: number; text: string; translated: string | null; area: [number, number, number, number] | null } | null;
  stamp: { said: number; written: number; about: About | null } | null;
  /** Where the spoken answer can be played from. */
  audio: string;
};

/** The part of the page to highlight, from 0 to 1. A table row is a slice of its table. */
export function areaOf(line: NonNullable<Verdict["line"]>): [number, number, number, number] | null {
  const [left, top, right, bottom] = line.box;
  if (line.box.length !== 4) return null;
  if (!line.row) return [left, top, right, bottom];
  const [from, to] = line.row.slice ?? [line.row.index / line.row.count, (line.row.index + 1) / line.row.count];
  return [left, top + (bottom - top) * from, right, top + (bottom - top) * to];
}

const STAMP_ABOUT: Record<string, About> = {
  frequency: "total",
  payment_years: "total",
  total_premium: "total",
  premium: "premium",
  sum_assured: "cover",
  maturity: "maturity",
};

export function toReply({ said, verdict, answer, language }: Result, audio: string): Reply {
  const { line, stamp, comparison } = verdict;
  return {
    said,
    kind: verdict.kind,
    unsure: verdict.reason === "unsure",
    answer,
    line: line && { id: line.id, page: line.page, text: line.text, translated: line.translations?.[language] ?? null, area: areaOf(line) },
    stamp: stamp && { ...stamp, about: STAMP_ABOUT[comparison?.about ?? ""] ?? null },
    audio,
  };
}
