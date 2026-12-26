// Writes the message a customer can send to the seller. Fixed wording: it asks, and never accuses.
import { WORDS, type Language } from "./lang/index.ts";
import type { Reply } from "./reply.ts";

const LONGEST_QUOTE = 300;

/** Null when the paper agrees with everything, because then there is nothing to ask. */
export function askSeller(replies: Pick<Reply, "said" | "kind" | "unsure" | "line">[], language: Language): string | null {
  const words = WORDS[language].message;
  const open = replies.filter((reply) => reply.kind !== "agree");
  if (open.length === 0) return null;
  const points = open.map(({ said, line, unsure }, index) => {
    // The policy's own words, never a translation, so the seller can find the line.
    const paper = !line ? (unsure ? words.which : words.missing)
      : line.text.length > LONGEST_QUOTE ? words.condition(line.page) : words.written(line.page, line.text);
    return `${open.length > 1 ? `${index + 1}. ` : ""}${words.said}: "${said}"\n${paper}`;
  });
  return [words.start(open.length), ...points, words.end].join("\n\n");
}
