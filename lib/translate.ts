// Translates every line of a paper once, so spoken answers don't have to wait for a translation.
import { numbersIn } from "./numbers.ts";
import type { Line } from "./paper.ts";
import { askText } from "./sarvam.ts";

const NAMES: Record<string, string> = { hi: "simple spoken Hindi in Devanagari script" };
const BATCH = 10;

const WORDS = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve"];

/** True if the translation keeps every number and adds none. "Two years" may become "2 साल". */
export function keepsNumbers(original: string, translation: string): boolean {
  const before = numbersIn(original);
  const after = numbersIn(translation);
  const spelled = WORDS.flatMap((word, value) => (new RegExp(`\\b${word}\\b`, "i").test(original) ? [value] : []));
  return before.every((n) => after.includes(n)) && after.every((n) => before.includes(n) || spelled.includes(n));
}

/** A translation is kept only if its numbers match the original line. */
export async function translateLines(lines: Line[], language: string): Promise<Line[]> {
  const useful = lines.filter((line) => !line.heading);
  const batches = Array.from({ length: Math.ceil(useful.length / BATCH) }, (_, i) => useful.slice(i * BATCH, (i + 1) * BATCH));
  const replies = await Promise.all(
    batches.map((batch) =>
      askText({
        system: `Translate each line of an insurance policy into ${NAMES[language]}, the way you would explain it to an elderly parent. Keep the exact meaning, every condition and every "not". Keep all numbers as digits, exactly as written. Write one row per line as: ID | translation. Write nothing else.`,
        user: batch.map((line) => `${line.id} | ${line.text}`).join("\n"),
        maxTokens: 2500,
      }),
    ),
  );
  const translated = new Map(
    replies.join("\n").split("\n").map((row) => {
      const cut = row.indexOf("|");
      return [row.slice(0, cut).trim(), row.slice(cut + 1).trim()] as const;
    }),
  );
  // Asked for a single line, the model sometimes leaves out the ID, or writes the word "ID".
  const only = useful.length === 1 ? replies[0].trim().replace(/^[^|\n]*\|/, "").trim() : undefined;
  return lines.map((line) => {
    const text = translated.get(line.id) ?? (line === useful[0] ? only : undefined);
    return text && keepsNumbers(line.text, text) ? { ...line, translations: { ...line.translations, [language]: text } } : line;
  });
}
