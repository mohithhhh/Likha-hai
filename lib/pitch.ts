// Splits a whole sales pitch into the separate promises in it, so each one can be checked on its own.
import { askText, sarvam } from "./sarvam.ts";
import type { Language } from "./answer.ts";
import type { Kind } from "./verdict.ts";

export const MOST_PROMISES = 8;
const FEWEST_WORDS = 6;
const OWN_WORDS = 0.75;
const SEPARATE = 0.45;
const SMALL_TALK = 0.7;

const SYSTEM = `You cut up what an insurance seller in India said, so that each fact is on its own line. The text may be Hindi, English or a mix, and may come from speech recognition.
Rules:
- Write each fact on its own line, starting with "- ", in the order it was said. Go through the whole text, up to the last word.
- Copy the seller's own words exactly, in the same language and script. Do not translate, correct, explain, judge, repeat or add anything.
- Facts are often joined only by a comma, "and", "और", "साथ में" or "भी". Cut there.
- Keep every number, and keep words like "only", "guaranteed", "no", "not", "any time", "बस", "पक्का", "नहीं" with their fact.
- Leave out greetings, small talk, names, questions, praise like "very good plan", and requests to sign.

Example. Text: "नमस्ते जी, हर साल बीस हज़ार देने हैं आठ साल तक, phone भी free मिलेगा और पैसा पूरा safe है"
- हर साल बीस हज़ार देने हैं आठ साल तक
- phone भी free मिलेगा
- पैसा पूरा safe है

Example. Text: "Basically it runs for thirty years, you pay for eight, and the company sends a yearly report."
- it runs for thirty years
- you pay for eight
- the company sends a yearly report`;

const wordsOf = (text: string) => text.normalize("NFC").toLowerCase().match(/[\p{L}\p{M}\p{N}%₹.,]+/gu)?.map((word) => word.replace(/[.,]+$/, "")).filter(Boolean) ?? [];

/** Short sentences are always one promise, so most checks skip the splitting. */
export const maybeSeveral = (said: string) => wordsOf(said).length >= FEWEST_WORDS;

/** Keeps only lines made of the seller's own words, so the model can't put a promise in their mouth. */
export function keepOwnWords(reply: string, said: string): string[] {
  const spoken = new Set(wordsOf(said));
  const found: string[] = [];
  for (const row of reply.split("\n")) {
    const text = row.match(/^\s*[-•*]\s+(.+)$/)?.[1].trim().replace(/^["“](.+)["”]$/, "$1").replace(/^(and|so|और|तो)[\s,]+/i, "").replace(/[।.,;]+$/, "");
    if (!text) continue;
    const words = wordsOf(text);
    if (words.length < 2) continue;
    const own = words.filter((word) => spoken.has(word)).length;
    const numbersKept = words.filter((word) => /\p{N}/u.test(word)).every((word) => spoken.has(word));
    if (own / words.length < OWN_WORDS || !numbersKept) continue;
    if (!found.includes(text)) found.push(text);
  }
  return found;
}

/** Drops a line that only says part of another line again. */
export function dropRepeats(rows: string[]): string[] {
  const words = rows.map((row) => new Set(wordsOf(row)));
  const inside = (small: Set<string>, big: Set<string>) => [...small].every((word) => big.has(word));
  return rows.filter((_, i) => !rows.some((__, j) => i !== j && inside(words[i], words[j]) && (words[j].size > words[i].size || j < i)));
}

/** Asks Prism which lines are small talk, and which belong to the line before them. Drops the first kind and joins the second. */
async function tidy(rows: string[], said: string): Promise<string[]> {
  if (rows.length < 2) return rows;
  const topic = (index: number) => ({
    type: "choice" as const,
    instructions: `Is part ${index + 1} a separate promise about a different topic, or does it belong with part ${index}?`,
    criteria: {
      separate: "It is about a different topic, and a customer would look it up separately in the policy: for example payment years, amount paid out, withdrawals, loans, charges, tax, bonus, cover, gifts",
      belongs: "It repeats, explains, limits or completes the part before it, is its condition or its result, or makes no sense alone",
    },
  });
  const talk = (index: number) => ({
    type: "choice" as const,
    instructions: `What is part ${index + 1}?`,
    criteria: {
      claim: "It states something about the policy, the money, the cover, a benefit, a gift, an offer or the company",
      talk: "It is only a greeting, small talk, general praise such as 'a very good plan', or a request to sign or listen",
    },
  });
  const { answers } = await sarvam().decisions.create({
    model: "sarvam-prism",
    state: { what_the_seller_said: said, parts: rows.map((row, index) => `${index + 1}: ${row}`) },
    questions: Object.fromEntries(rows.flatMap((_, index) => [[`talk_${index}`, talk(index)], ...(index ? [[`topic_${index}`, topic(index)]] : [])])),
  });
  const chance = (question: string, option: string) => (answers[question] as { probabilities: Record<string, number> } | undefined)?.probabilities[option] ?? 0;
  const joined: string[] = [];
  let before = -1;
  rows.forEach((row, index) => {
    if (chance(`talk_${index}`, "talk") >= SMALL_TALK) return;
    if (before === index - 1 && index > 0 && chance(`topic_${index}`, "separate") < SEPARATE) joined[joined.length - 1] += `, ${row}`;
    else joined.push(row);
    before = index;
  });
  return joined;
}

/** Returns the promises in the order they were said. Fewer than two means it should be checked as it is. */
export async function splitPitch(said: string): Promise<string[]> {
  if (!maybeSeveral(said)) return [said];
  const rows = dropRepeats(keepOwnWords(await askText({ system: SYSTEM, user: said, maxTokens: 900 }), said));
  const found = await tidy(rows, said);
  return found.length < 2 ? [said] : found;
}

const HI_KIND = { conflict: "काग़ज़ से अलग", conditional: "में पूरी बात नहीं बताई गई", agree: "लिखी है", not_found: "काग़ज़ में नहीं मिली" };

/** The spoken summary: how many of each, then the first two answers where the paper says otherwise. */
export function sumUp(items: { kind: Kind; answer: string }[], language: Language): string {
  const count = (kind: Kind) => items.filter((item) => item.kind === kind).length;
  const order = ["conflict", "conditional", "not_found", "agree"] as const;
  const hi = language === "hi";
  const parts = order.filter((kind) => count(kind)).map((kind) => {
    const n = count(kind);
    if (hi) return `${n} ${kind === "conflict" ? `${HI_KIND.conflict} ${n > 1 ? "हैं" : "है"}` : kind === "conditional" ? HI_KIND.conditional : `${HI_KIND[kind]}${n > 1 && kind === "agree" ? "" : ""}`}`;
    return { conflict: `${n} ${n > 1 ? "don't" : "doesn't"} match the paper`, conditional: `${n} ${n > 1 ? "have" : "has"} a catch`, agree: `${n} ${n > 1 ? "are" : "is"} written`, not_found: `${n} I couldn't find` }[kind];
  });
  const wrong = items.filter((item) => item.kind === "conflict");
  const read = wrong.slice(0, 2).map((item) => item.answer);
  const more = wrong.length > 2 ? (hi ? "बाक़ी स्क्रीन पर देखिए।" : "See the rest on the screen.") : "";
  const opening = hi ? `उन्होंने ${items.length} बातें कहीं। ${parts.join(", ")}।` : `They made ${items.length} promises. ${parts.join(", ")}.`;
  return [opening, ...read, more].filter(Boolean).join(" ");
}
