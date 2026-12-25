// What the server sends to the screen. Kept small, and shared by the live and saved answers.
import type { Result } from "./check.ts";
import type { Kind, Verdict } from "./verdict.ts";

export type Reply = {
  said: string;
  kind: Kind;
  unsure: boolean;
  answer: string;
  line: { id: string; page: number; text: string; hindi: string | null; area: [number, number, number, number] | null } | null;
  stamp: { said: number; written: number; about: string } | null;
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

const STAMP_ABOUT: Record<string, string> = {
  frequency: "Total premiums over the full term",
  payment_years: "Total premiums over the full term",
  total_premium: "Total premiums over the full term",
  premium: "Each premium",
  sum_assured: "Life cover",
  maturity: "Money at maturity",
};

export function toReply({ said, verdict, answer }: Result, audio: string): Reply {
  const { line, stamp, comparison } = verdict;
  return {
    said,
    kind: verdict.kind,
    unsure: verdict.reason === "unsure",
    answer,
    line: line && { id: line.id, page: line.page, text: line.text, hindi: line.translations?.hi ?? null, area: areaOf(line) },
    stamp: stamp && { ...stamp, about: STAMP_ABOUT[comparison?.about ?? ""] ?? "" },
    audio,
  };
}
