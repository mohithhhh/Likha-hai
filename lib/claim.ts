// Turns what the seller said into one clear claim that can be compared with the paper.
import { FREQUENCIES, type Frequency } from "./facts.ts";
import { numbersIn } from "./numbers.ts";
import { forLanguageOf } from "./lang/index.ts";
import { askText } from "./sarvam.ts";

export const CLAIM_FIELDS = [
  "premium",
  "payment_years",
  "policy_years",
  "total_premium",
  "sum_assured",
  "maturity",
  "lock_in_years",
  "free_look_days",
] as const;
export type ClaimField = (typeof CLAIM_FIELDS)[number];

export type Claim = {
  /** The whole promise as one plain English sentence. */
  english: string;
  numbers: { field: ClaimField; value: number }[];
  frequency: Frequency | null;
  guaranteed: boolean;
  approximate: boolean;
  /** True when the promise also says something the numbers and frequency don't cover. */
  hasMore: boolean;
};

const SYSTEM = `You turn one spoken promise by an insurance seller in India into simple rows. The text may be Hindi, English or a mix, and comes from speech recognition.
Do not judge whether the promise is true. Do not add anything that was not said.
- english: a faithful one-sentence English translation of the whole promise. Keep words like "only", "guaranteed", "any time", "no".
- numbers: every amount or period that is said, converted to plain numbers (1 lakh = 100000, dedh lakh = 150000, saadhe das lakh = 1050000, 1 crore = 10000000).
  premium: what is paid at each payment. payment_years: for how many years premiums are paid. policy_years: how long the policy lasts. "You can take money out after 3 years" is not a policy length: leave the number out and answer yes to "more".
  total_premium: only if the promise is about the total paid. sum_assured: money paid to the family on death, or life cover.
  maturity: money received at the end. lock_in_years: only if the promise says money is locked for that long. free_look_days: days to return the policy.
  "One time", "once", "every year" and "a year" say how often, not for how many years: never write payment_years or policy_years for them.
  Percentages, charges, limits and counts of anything else are not premium, payment_years or policy_years.
  If a number fits none of these exactly, leave it out and answer yes to "more".
- frequency: how often the CUSTOMER PAYS THE PREMIUM, and nothing else. "single" only if the promise says money is paid just one time ever. "Once a year" is "yearly". Use "none" if the promise does not say how often the premium is paid, even if it says "every year" or "a year" about something else, such as a charge, a return, a gift, a claim or a withdrawal. "Pay for six years" is a number of years, not a frequency.
  If a frequency word is about something else, answer yes to "more".
- guaranteed: yes only if a guarantee or certainty is said.
- approximate: yes only if a word like "about" or "around" is said.
- more: yes if the promise says anything important that numbers and frequency do not capture, otherwise no.

Write only these rows. Repeat the number row for each number, or leave it out if there is none:
english | <sentence>
number | <field> | <plain number>
frequency | <single, yearly, half_yearly, quarterly, monthly or none>
guaranteed | <yes or no>
approximate | <yes or no>
more | <yes or no>

Example. Promise: "बस एक बार पैसा देना है"
english | You have to pay money only once.
frequency | single
guaranteed | no
approximate | no
more | no

Example. Promise: "Har saal pachaas hazaar, aur doctor bhi free"
english | Fifty thousand every year, and a doctor is free too.
number | premium | 50000
frequency | yearly
guaranteed | no
approximate | no
more | yes

Example. Promise: "हर साल दो percent service charge कटेगा"
english | A two percent service charge will be deducted every year.
frequency | none
guaranteed | no
approximate | no
more | yes`;

// "Twenty lakh guaranteed" is money at the end. It's only life cover if the promise says so.
const LIFE_COVER = /death|die[sd]?\b|dying|demise|pass(es|ed)? away|happens?|famil|nominee|wife|husband|spouse|child|son\b|daughter|cover|assured|insur|protect|risk/i;

// "इसमें" becomes "in this", which leaves the judge guessing what "this" is.
const LOOSE_END = /( \S+) (?:in (?:this|it)|here)(?=[.!]?$)/i;

export function parseClaim(text: string): Claim {
  const claim: Claim = { english: "", numbers: [], frequency: null, guaranteed: false, approximate: false, hasMore: false };
  for (const row of text.split("\n")) {
    const [key, first = "", second = ""] = row.split("|").map((part) => part.trim());
    const yes = first.toLowerCase() === "yes";
    if (key === "english") claim.english = first.replace(LOOSE_END, "$1 in this plan");
    else if (key === "number" && CLAIM_FIELDS.includes(first as ClaimField) && second !== "" && Number.isFinite(Number(second))) {
      claim.numbers.push({ field: first as ClaimField, value: Number(second) });
    } else if (key === "frequency" && FREQUENCIES.includes(first as Frequency)) claim.frequency = first as Frequency;
    else if (key === "guaranteed") claim.guaranteed = yes;
    else if (key === "approximate") claim.approximate = yes;
    else if (key === "more") claim.hasMore = yes;
  }
  if (!claim.english) throw new Error("The promise could not be understood.");
  if (!LIFE_COVER.test(claim.english)) {
    claim.numbers = claim.numbers.map((item) => (item.field === "sum_assured" ? { ...item, field: "maturity" } : item));
  }
  // "After the lock-in ends" gives no number, and the model may fill in 0. Zero only counts if something is denied.
  if (!/\b(no|not|never|nothing|without|zero|any ?time|whenever|immediately)\b|n't\b/i.test(claim.english)) {
    claim.numbers = claim.numbers.filter((item) => item.value !== 0);
  }
  // The 1 in "1 time in a year" is how often, not an amount or a number of years.
  if (claim.frequency && /\b(1|one) time\b|\bonce\b/i.test(claim.english)) {
    claim.numbers = claim.numbers.filter((item) => item.value !== 1);
  }
  // "1 lakh a year for 10 years" says 10 once, so it can't be both the paying period and the policy length.
  const paying = claim.numbers.find((item) => item.field === "payment_years");
  if (paying && numbersIn(claim.english).filter((value) => value === paying.value).length === 1) {
    claim.numbers = claim.numbers.filter((item) => item.field !== "policy_years" || item.value !== paying.value);
  }
  return claim;
}

export async function readClaim(said: string): Promise<Claim> {
  return parseClaim(await askText({ system: forLanguageOf(said, SYSTEM), user: said, maxTokens: 300 }));
}
