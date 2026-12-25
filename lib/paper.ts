// Reads a policy with Document AI and turns it into numbered lines.
import type { ReadStream } from "node:fs";
import { sarvam } from "./sarvam.ts";
import { rowsOf } from "./table.ts";
import { sentences } from "./text.ts";

export type Line = {
  id: string;
  page: number;
  text: string;
  /** Position of the block on the page, from 0 to 1: [left, top, right, bottom]. */
  box: number[];
  /** For table rows: which row this is, and which part of the table's height it takes (0 to 1). */
  row?: { index: number; count: number; slice?: [number, number] };
  /** Titles and table headings. They give context but are never shown as evidence. */
  heading?: boolean;
  /** The line in other languages, by language code. */
  translations?: Record<string, string>;
};

const FINISHED = new Set(["completed", "partially_completed", "failed", "rejected"]);

type Block = { text?: string; layout_tag?: string; reading_order?: number; bbox_norm?: number[] };

// "image" blocks hold a description written by AI, not words printed on the paper. They must never be quoted.
const NOT_PAPER_TEXT = new Set(["image", "page-number"]);

/** Splits one page's blocks into lines. Each table row becomes its own line: "Policy term: 20 years". */
export function toLines(page: number, blocks: Block[]): Omit<Line, "id">[] {
  const ordered = blocks
    .filter((block) => !NOT_PAPER_TEXT.has(block.layout_tag ?? ""))
    .sort((a, b) => (a.reading_order ?? 0) - (b.reading_order ?? 0));
  return ordered.flatMap((block) => {
    const text = block.text ?? "";
    const box = block.bbox_norm ?? [];
    const rows = rowsOf(text);
    if (rows.length > 0) {
      return rows
        .map(({ text, heading, slice }, index) => ({
          page, text, box, row: { index, count: rows.length, slice }, ...(heading && { heading }),
        }))
        .filter((line) => line.text);
    }
    const heading = /title|header|headline/i.test(block.layout_tag ?? "");
    return sentences(text).map((sentence) => ({ page, text: sentence, box, ...(heading && { heading }) }));
  });
}

/** Reads a file with Document AI. Returns its lines in order, with page numbers starting at 1. */
export async function readLines(file: Blob | ReadStream, patience = 120_000): Promise<Omit<Line, "id">[]> {
  const { docAi } = sarvam();
  const job = await docAi.parse({ file: [file], language: "en-IN", output_format: "json" });
  const deadline = Date.now() + patience;
  let status = "pending";
  while (!FINISHED.has(status) && Date.now() < deadline) {
    await new Promise((resolve) => setTimeout(resolve, 1000));
    status = (await docAi.getStatus(job.job_id)).status;
  }
  if (status !== "completed") {
    // A half-read policy could hide the very line that matters.
    throw new Error(`The paper could not be read completely (status: ${status}).`);
  }
  const results = (await docAi.getResults(job.job_id)) as { documents?: { pages?: { page_num?: number; blocks?: Block[] }[] }[] };
  return (results.documents ?? []).flatMap((doc) => (doc.pages ?? []).flatMap((page) => toLines(page.page_num ?? 1, page.blocks ?? [])));
}

export const numbered = (lines: Omit<Line, "id">[]): Line[] => lines.map((line, index) => ({ id: `L${index + 1}`, ...line }));
