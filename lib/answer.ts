// Turns a verdict into the sentence that is spoken. Fixed wording, so nothing is made up at this step.
import type { ClaimField } from "./claim.ts";
import type { Facts, Frequency } from "./facts.ts";
import { WORDS, type Language } from "./lang/index.ts";
import type { Verdict } from "./verdict.ts";

export type { Language } from "./lang/index.ts";

const YEARS: ClaimField[] = ["payment_years", "policy_years", "lock_in_years"];
const LONGEST = 320;

function quantity(field: ClaimField, value: number, language: Language): string {
  const { amount, years, days } = WORDS[language].speech;
  if (YEARS.includes(field)) return years(value);
  if (field === "free_look_days") return days(value);
  if (value >= 1e7) return amount(String(Number((value / 1e7).toFixed(4))), "crore");
  if (value >= 1e5) return amount(String(Number((value / 1e5).toFixed(4))), "lakh");
  return amount(value.toLocaleString("en-IN"), "none");
}

export function speak(verdict: Verdict, facts: Facts, language: Language): string {
  const words = WORDS[language].speech;
  const { kind, line, comparison } = verdict;
  if (kind === "not_found" || !line) return verdict.reason === "silent" ? words.silent : words.unsure;

  const quote = language === "en" ? line.text : line.translations?.[language];
  // Reading out half a sentence could drop the condition that matters, so a long one is only pointed to.
  const readOut = quote && quote.length <= LONGEST ? words.says(line.page, quote) : words.marked(line.page);

  if (kind === "agree") return `${words.agree} ${readOut}`;
  if (kind === "conditional") return `${words.catch} ${readOut}`;
  if (comparison?.about === "frequency") {
    const years = facts.numbers.find((fact) => fact.field === "payment_years")?.value;
    return words.pays(line.page, words.frequency[comparison.written as Frequency], years, words.frequency[comparison.said as Frequency]);
  }
  if (comparison) {
    const field = comparison.about as ClaimField;
    return `${words.otherwise} ${words.notThis(line.page, quantity(field, Number(comparison.written), language), quantity(field, Number(comparison.said), language))}`;
  }
  return `${words.otherwise} ${readOut}`;
}
