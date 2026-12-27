// Decides the answer. No AI calls here: only rules, so every one of them can be tested.
//
// Two independent opinions are combined:
//   1. Plain code compares amounts, years and payment frequency with the facts found in the paper.
//   2. Sarvam Prism says how the whole paper relates to the promise.
// Red always needs Prism to be at least 90% sure, even when the code found a mismatch. If the two
// clash, or if Prism is unsure, the answer is "not_found" rather than a guess.
import type { Claim, ClaimField } from "./claim.ts";
import type { Facts, NumberFact, NumberField } from "./facts.ts";
import { near, numbersIn } from "./numbers.ts";
import type { Line } from "./paper.ts";

export type Kind = "agree" | "conflict" | "conditional" | "not_found";

export type Opinion = Record<Kind, number> & {
  line: string;
  lineProbability: number;
  /** When a paper lists several charges, "no charges" is contradicted by each of them. This is their share together. */
  chargesTogether?: number;
};

export type Comparison = {
  about: ClaimField | "frequency";
  kind: "agree" | "conflict" | "conditional";
  line: string;
  said: number | string;
  written: number | string;
};

export type Verdict = {
  kind: Kind;
  /** Why the answer is "not_found": the paper is silent, or we are not sure enough. */
  reason: "code" | "prism" | "silent" | "unsure";
  line: Line | null;
  comparison: Comparison | null;
  /** The SAID / WRITTEN figures in rupees, when both are known. */
  stamp: { said: number; written: number } | null;
};

export const LIMITS = { conflict: 0.9, agree: 0.7, conditional: 0.6, line: 0.3, clash: 0.5, catch: 0.9, betterLine: 0.85, silent: 0.7 };

const APPROXIMATE = 0.05;

const WORDS = ["one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve"];
/** Numbers on a line, including small ones written as words: "the first two full years". */
const numbersOn = (text: string) => [
  ...numbersIn(text),
  ...(text.toLowerCase().match(/[a-z]+/g) ?? []).map((word) => WORDS.indexOf(word) + 1).filter((value) => value > 0),
];

const SAME_FIELD: Partial<Record<ClaimField, NumberField>> = {
  premium: "premium",
  payment_years: "payment_years",
  policy_years: "policy_years",
  total_premium: "total_premium",
  sum_assured: "sum_assured",
  lock_in_years: "lock_in_years",
  free_look_days: "free_look_days",
};

function compareMaturity(said: number, claim: Claim, facts: Facts): Comparison | null {
  const tolerance = claim.approximate ? APPROXIMATE : 0;
  const guaranteed = facts.numbers.find((fact) => fact.field === "guaranteed_maturity");
  const illustrated = facts.numbers.filter((fact) => fact.field === "illustrated_maturity");
  const result = (kind: Comparison["kind"], fact: NumberFact): Comparison => ({
    about: "maturity", kind, line: fact.line, said, written: fact.value,
  });
  // Promising the guaranteed amount or less is safe.
  if (guaranteed && (said <= guaranteed.value || near(said, guaranteed.value, tolerance))) return result("agree", guaranteed);
  const scenario = illustrated.find((fact) => near(said, fact.value, tolerance));
  if (claim.guaranteed) {
    if (guaranteed) return result("conflict", guaranteed);
    return scenario ? result("conflict", scenario) : null;
  }
  if (scenario) return result("conditional", scenario);
  return guaranteed ? result("conflict", guaranteed) : null;
}

/** Compares everything in the promise that is a number or a payment frequency. */
export function compare(claim: Claim, facts: Facts): Comparison[] {
  const found: Comparison[] = [];
  const { frequency } = facts;
  if (claim.frequency && frequency) {
    found.push({
      about: "frequency",
      kind: claim.frequency === frequency.value ? "agree" : "conflict",
      line: frequency.line,
      said: claim.frequency,
      written: frequency.value,
    });
  }
  for (const { field, value } of claim.numbers) {
    if (field === "maturity") {
      const result = compareMaturity(value, claim, facts);
      if (result) found.push(result);
      continue;
    }
    const fact = facts.numbers.find((candidate) => candidate.field === SAME_FIELD[field]);
    if (!fact) continue;
    const same = near(value, fact.value, claim.approximate ? APPROXIMATE : 0);
    found.push({ about: field, kind: same ? "agree" : "conflict", line: fact.line, said: value, written: fact.value });
  }
  return found;
}

/** The rupee stamp: what the seller's version costs in total, against what the paper says. */
export function stampFor(claim: Claim, comparison: Comparison, facts: Facts): Verdict["stamp"] {
  if (comparison.kind !== "conflict") return null;
  const value = (field: NumberField) => facts.numbers.find((fact) => fact.field === field)?.value;
  if (["premium", "total_premium", "sum_assured", "maturity"].includes(comparison.about)) {
    return { said: Number(comparison.said), written: Number(comparison.written) };
  }
  const premium = value("premium");
  const total = value("total_premium");
  if (!premium || !total) return null;
  if (comparison.about === "frequency" && claim.frequency === "single") return { said: premium, written: total };
  if (comparison.about === "payment_years" && facts.frequency?.value === "yearly") {
    return { said: premium * Number(comparison.said), written: total };
  }
  return null;
}

export function decide(claim: Claim, facts: Facts, opinion: Opinion, lines: Line[]): Verdict {
  const lineOf = (id: string) => lines.find((line) => line.id === id) ?? null;
  const unsure: Verdict = { kind: "not_found", reason: "unsure", line: null, comparison: null, stamp: null };

  // If the number that was said is printed on the line Prism picked, the promise is about that line.
  // Comparing it with a different fact would accuse the seller of something they never said.
  const printed = numbersOn(lineOf(opinion.line)?.text ?? "");
  // "Every year" can be about a charge, a bonus or a withdrawal. If Prism is very sure that another line
  // decides it, the words were not about how often the premium is paid. "Pay only once" always is.
  const elsewhere = opinion.lineProbability >= LIMITS.betterLine;
  const comparisons = compare(claim, facts).filter((item) => {
    if (item.line === opinion.line) return true;
    if (item.about === "frequency") return item.said === "single" || !elsewhere;
    return !(item.kind === "conflict" && typeof item.said === "number" && printed.includes(item.said));
  });
  const kind = (["conflict", "conditional", "agree"] as const).find((k) => comparisons.some((item) => item.kind === k));
  const candidates = comparisons.filter((item) => item.kind === kind);
  // When several facts fit, show the one on the line Prism picked.
  const worst = candidates.find((item) => item.line === opinion.line) ?? candidates[0];

  // "10 years, 9.4 lakh" is not true just because the 10 years are. Every number has to check out.
  const allNumbersFit = comparisons.filter((item) => item.about !== "frequency").length >= claim.numbers.length;

  if (worst && (worst.kind !== "agree" || allNumbersFit)) {
    if (worst.kind === "conflict" && opinion.agree >= LIMITS.clash) return unsure;
    if (worst.kind === "agree" && opinion.conflict >= LIMITS.clash && !claim.hasMore) return unsure;
    // Two keys: the code cannot turn an answer red alone. A misheard number must not accuse anyone.
    const backed = worst.kind === "conflict" ? opinion.conflict >= LIMITS.conflict : opinion.agree + opinion.conditional >= LIMITS.clash;
    if (backed && (!claim.hasMore || worst.kind === "conflict")) {
      const written = lineOf(worst.line);
      const better = lineOf(opinion.line);
      // If Prism is very sure that another line decides it, the number was probably about something else.
      if (worst.kind === "conflict" && worst.about !== "frequency" && better && better.id !== worst.line && opinion.lineProbability >= LIMITS.betterLine) {
        return { kind: "conflict", reason: "prism", line: better, comparison: null, stamp: null };
      }
      return { kind: worst.kind, reason: "code", line: written, comparison: worst, stamp: stampFor(claim, worst, facts) };
    }
  }

  const line = Math.max(opinion.lineProbability, opinion.chargesTogether ?? 0) >= LIMITS.line ? lineOf(opinion.line) : null;
  const best = (["conflict", "conditional", "agree", "not_found"] as const).reduce((a, b) => (opinion[b] > opinion[a] ? b : a));
  if (best === "not_found") return opinion.not_found >= LIMITS.silent ? { ...unsure, reason: "silent" } : unsure;
  // No line to show means no verdict.
  if (!line) return unsure;
  // Clearly not the whole truth, but not clearly false either: say there is a catch.
  if (best === "conflict" && opinion.conflict < LIMITS.conflict) {
    if (opinion.conflict + opinion.conditional < LIMITS.catch) return unsure;
    return { kind: "conditional", reason: "prism", line, comparison: null, stamp: null };
  }
  const catches = best === "conditional" && opinion.conflict + opinion.conditional >= LIMITS.catch;
  if (opinion[best] < LIMITS[best] && !catches) return unsure;
  return { kind: best, reason: "prism", line, comparison: null, stamp: null };
}
