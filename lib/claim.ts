// Turns what the seller said into one clear claim that can be compared with the paper.
import { FREQUENCIES, type Frequency } from "./facts.ts";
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
  "One time" or "once" is a frequency, not a number of years.
  If a number fits none of these exactly, leave it out and answer yes to "more".
- frequency: "single" only if the promise says money is paid just one time ever. "Once a year" is "yearly". Use "none" if it is not said.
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
more | yes`;

export function parseClaim(text: string): Claim {
  const claim: Claim = { english: "", numbers: [], frequency: null, guaranteed: false, approximate: false, hasMore: false };
  for (const row of text.split("\n")) {
    const [key, first = "", second = ""] = row.split("|").map((part) => part.trim());
    const yes = first.toLowerCase() === "yes";
    if (key === "english") claim.english = first;
    else if (key === "number" && CLAIM_FIELDS.includes(first as ClaimField) && second !== "" && Number.isFinite(Number(second))) {
      claim.numbers.push({ field: first as ClaimField, value: Number(second) });
    } else if (key === "frequency" && FREQUENCIES.includes(first as Frequency)) claim.frequency = first as Frequency;
    else if (key === "guaranteed") claim.guaranteed = yes;
    else if (key === "approximate") claim.approximate = yes;
    else if (key === "more") claim.hasMore = yes;
  }
  if (!claim.english) throw new Error("The promise could not be understood.");
  return claim;
}

export async function readClaim(said: string): Promise<Claim> {
  return parseClaim(await askText({ system: SYSTEM, user: said, maxTokens: 300 }));
}
