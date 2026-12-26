// Small helpers around the wording in lib/lang.
import { ALL_LANGUAGES, WORDS, type Language } from "@/lib/lang/index.ts";
import type { Words } from "@/lib/lang/shape.ts";
import type { Reply } from "@/lib/reply.ts";

export const UI = Object.fromEntries(ALL_LANGUAGES.map((language) => [language, WORDS[language].ui])) as Record<Language, Words["ui"]>;

export const isProblem = (code: string): code is keyof Words["problems"] => code in WORDS.en.problems;
export const problemIn = (code: string, language: Language, otherwise: keyof Words["problems"] = "failed") =>
  WORDS[language].problems[isProblem(code) ? code : otherwise];

export const verdictOf = (reply: Reply, language: Language) =>
  WORDS[language].verdicts[reply.kind === "not_found" ? (reply.unsure ? "unsure" : "silent") : reply.kind];

/** The scorecard's headline: the most serious result first. */
export function scoreOf(replies: Reply[], language: Language): string {
  const count = (kind: Reply["kind"]) => replies.filter((reply) => reply.kind === kind).length;
  const worst = (["conflict", "conditional", "not_found"] as const).find(count) ?? "agree";
  return WORDS[language].score[worst](count(worst), replies.length);
}

export const rupeesIn = (amount: string, language: Language) =>
  amount.replace(/([\d.]+) (lakh|crore)/, (_, value: string, unit: "lakh" | "crore") => `${value} ${WORDS[language].units[unit](value)}`);
