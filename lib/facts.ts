// Pulls the key facts out of a policy. The model only names a line and a value. The quote is always taken
// from the paper itself, and a fact is dropped if its value is not in that line.
import type { Line } from "./paper.ts";
import { numbersIn } from "./numbers.ts";
import { askText } from "./sarvam.ts";

export const NUMBER_FIELDS = [
  "premium",
  "payment_years",
  "policy_years",
  "total_premium",
  "sum_assured",
  "guaranteed_maturity",
  "illustrated_maturity",
  "lock_in_years",
  "free_look_days",
] as const;
export type NumberField = (typeof NUMBER_FIELDS)[number];

export const FREQUENCIES = ["single", "yearly", "half_yearly", "quarterly", "monthly"] as const;
export type Frequency = (typeof FREQUENCIES)[number];

export type NumberFact = { field: NumberField; value: number; line: string };
export type FrequencyFact = { value: Frequency; line: string };
export type Facts = { numbers: NumberFact[]; frequency: FrequencyFact | null };

const FREQUENCY_WORDS: Record<Frequency, RegExp> = {
  single: /single|once|one[- ]time/i,
  yearly: /(?<!half[- ])(yearly|annual|every year)/i,
  half_yearly: /half[- ]yearly|semi[- ]annual/i,
  quarterly: /quarter/i,
  monthly: /month/i,
};

// Words that must appear on the line, or in the heading above it, for a number to count as that fact.
const FIELD_WORDS: Record<NumberField, RegExp> = {
  premium: /premium|instal/i,
  payment_years: /premium|pay/i,
  policy_years: /term|policy/i,
  total_premium: /premium/i,
  sum_assured: /assured|cover|death/i,
  guaranteed_maturity: /matur/i,
  illustrated_maturity: /matur|fund value/i,
  lock_in_years: /lock/i,
  free_look_days: /free.?look/i,
};
// A yearly income is not the amount paid at maturity.
const YEARLY_INCOME = /income|p\.\s?a\.|per annum/i;

/** The headings directly above a line. */
function headingsAbove(lines: Line[], index: number): string {
  let i = index - 1;
  while (i >= 0 && !lines[i].heading) i--;
  const found: string[] = [];
  for (; i >= 0 && lines[i].heading; i--) found.push(lines[i].text);
  return found.join(" ");
}

/** Drops every fact that the paper itself does not back up. */
export function keepProven(raw: { numbers: NumberFact[]; frequency: FrequencyFact | null }, lines: Line[]): Facts {
  const byId = new Map(lines.map((line) => [line.id, line.text]));
  const seen = new Set<string>();
  const numbers = raw.numbers.filter((fact) => {
    const key = `${fact.field}:${fact.value}`;
    const text = byId.get(fact.line) ?? "";
    if (seen.has(key) || !fact.value || !numbersIn(text).includes(fact.value)) return false;
    const context = `${headingsAbove(lines, lines.findIndex((line) => line.id === fact.line))} ${text}`;
    if (!FIELD_WORDS[fact.field].test(context)) return false;
    if (fact.field.endsWith("_maturity") && YEARLY_INCOME.test(text)) return false;
    seen.add(key);
    return true;
  });
  // Brochures print several sample premiums or terms. If a paper gives more than one value, we can't know
  // which one is this customer's, so the code stays out of it and leaves the question to Prism.
  const clear = numbers.filter(
    (fact) => fact.field === "illustrated_maturity" || !numbers.some((other) => other.field === fact.field && other.value !== fact.value),
  );
  const { frequency } = raw;
  const text = byId.get(frequency?.line ?? "") ?? "";
  // The same goes for a line that offers a choice, such as "yearly, half-yearly or monthly".
  const offered = FREQUENCIES.filter((name) => FREQUENCY_WORDS[name].test(text));
  const proven = frequency && offered.length === 1 && offered[0] === frequency.value;
  return { numbers: clear, frequency: proven ? { value: frequency.value, line: frequency.line } : null };
}

const SYSTEM = `You extract facts from an Indian life insurance benefit illustration. Each line has an ID.
Return only facts the paper states. Never calculate or guess. Leave out anything that is missing.
"line" is the ID of the line that contains the value.
Fields:
- premium: amount of one premium payment, in rupees
- payment_years: number of years premiums are paid (leave out for a single premium)
- policy_years: policy term in years
- total_premium: total of all premiums over the payment term, in rupees
- sum_assured: life cover or sum assured on death, in rupees
- guaranteed_maturity: guaranteed maturity amount, in rupees (leave out if there is none)
- illustrated_maturity: a maturity amount or fund value that is NOT guaranteed, in rupees. Return one entry for EACH scenario, for example one for 4% and one for 8%
- lock_in_years: only if the paper uses the words lock-in
- free_look_days: length of the free look period in days
- frequency: how often premiums are paid: single, yearly, half_yearly, quarterly or monthly

Write one fact per row as: field | value | line ID
Write plain numbers without commas or units. Always start with the frequency row. Write only the rows, nothing else. Example:
frequency | yearly | L5
premium | 25000 | L4`;

/** Reads rows such as "premium | 25000 | L4". Anything malformed is ignored. */
export function parseRows(text: string): { numbers: NumberFact[]; frequency: FrequencyFact | null } {
  const numbers: NumberFact[] = [];
  let frequency: FrequencyFact | null = null;
  for (const row of text.split("\n")) {
    const [field, value, line] = row.split("|").map((part) => part.trim());
    if (!line) continue;
    if (field === "frequency" && FREQUENCIES.includes(value as Frequency)) {
      frequency ??= { value: value as Frequency, line };
    } else if (NUMBER_FIELDS.includes(field as NumberField) && value !== "" && Number.isFinite(Number(value))) {
      numbers.push({ field: field as NumberField, value: Number(value), line });
    }
  }
  return { numbers, frequency };
}

const PART = 30_000;

/** Cuts a long paper into parts of whole lines. */
export function partsOf(lines: Line[], characters = PART, count = Infinity): Line[][] {
  const parts: Line[][] = [[]];
  let size = 0;
  for (const line of lines) {
    if (parts.at(-1)!.length > 0 && (size + line.text.length > characters || parts.at(-1)!.length >= count)) {
      parts.push([]);
      size = 0;
    }
    parts.at(-1)!.push(line);
    size += line.text.length;
  }
  return parts;
}

export async function findFacts(lines: Line[]): Promise<Facts> {
  const found = await Promise.all(
    partsOf(lines).map((part) =>
      askText({ system: SYSTEM, user: part.map((line) => `${line.id}: ${line.text}`).join("\n"), maxTokens: 900, allowCut: true }).then(parseRows),
    ),
  );
  const frequencies = found.flatMap((part) => part.frequency ?? []);
  const same = frequencies.every((item) => item.value === frequencies[0].value);
  return keepProven({ numbers: found.flatMap((part) => part.numbers), frequency: (same && frequencies[0]) || null }, lines);
}
