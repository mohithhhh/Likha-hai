// Turns a verdict into the sentence that is spoken. Fixed wording, so nothing is made up at this step.
import type { ClaimField } from "./claim.ts";
import type { Facts, Frequency } from "./facts.ts";
import type { Verdict } from "./verdict.ts";

export type Language = "hi" | "en";

const YEARS: ClaimField[] = ["payment_years", "policy_years", "lock_in_years"];

const HI_FREQUENCY: Record<Frequency, string> = {
  single: "सिर्फ़ एक बार", yearly: "हर साल", half_yearly: "हर छह महीने", quarterly: "हर तीन महीने", monthly: "हर महीने",
};
const EN_FREQUENCY: Record<Frequency, string> = {
  single: "only once", yearly: "every year", half_yearly: "every six months", quarterly: "every three months", monthly: "every month",
};

function amount(value: number, language: Language): string {
  const words = language === "hi" ? { crore: "करोड़", lakh: "लाख", rupees: "रुपये" } : { crore: "crore", lakh: "lakh", rupees: "rupees" };
  if (value >= 1e7) return `${Number((value / 1e7).toFixed(4))} ${words.crore} ${words.rupees}`;
  if (value >= 1e5) return `${Number((value / 1e5).toFixed(4))} ${words.lakh} ${words.rupees}`;
  return `${value.toLocaleString("en-IN")} ${words.rupees}`;
}

function quantity(field: ClaimField, value: number, language: Language): string {
  if (YEARS.includes(field)) return language === "hi" ? `${value} साल` : `${value} years`;
  if (field === "free_look_days") return language === "hi" ? `${value} दिन` : `${value} days`;
  return amount(value, language);
}

const LONGEST = 320;

export function speak(verdict: Verdict, facts: Facts, language: Language): string {
  const hi = language === "hi";
  const { kind, line, comparison } = verdict;
  if (kind === "not_found" || !line) {
    if (verdict.reason === "silent") {
      return hi
        ? "यह बात इस काग़ज़ में कहीं नहीं लिखी है। साइन करने से पहले इसे लिखकर माँगिए।"
        : "This is not written anywhere in this paper. Ask for it in writing before you sign.";
    }
    return hi
      ? "इस काग़ज़ से यह बात पक्की नहीं हो रही। उनसे पूछिए, यह किस पेज पर लिखा है?"
      : "I can't confirm this from the paper. Ask them which page it is written on.";
  }

  const page = hi ? `पेज ${line.page} पर` : `Page ${line.page}`;
  const quote = hi ? line.translations?.hi : line.text;
  // Reading out half a sentence could drop the condition that matters, so a long one is only pointed to.
  const text = quote && quote.length <= LONGEST ? quote : null;
  const readOut = text ? (hi ? `${page} लिखा है: ${text}` : `${page} says: ${text}`) : hi ? `${page} निशान लगी लाइन पढ़िए।` : `Read the marked line on page ${line.page}.`;

  if (kind === "agree") return hi ? `हाँ, यह लिखा है। ${readOut}` : `Yes, this is written. ${readOut}`;
  if (kind === "conditional") return hi ? `पूरी बात यह नहीं है। ${readOut}` : `There's a catch. ${readOut}`;

  if (comparison?.about === "frequency") {
    const years = facts.numbers.find((fact) => fact.field === "payment_years")?.value;
    const said = comparison.said as Frequency;
    const written = comparison.written as Frequency;
    return hi
      ? `${page} लिखा है, पैसा ${HI_FREQUENCY[written]} देना है${years ? `, ${years} साल तक` : ""}। ${HI_FREQUENCY[said]}, यह कहाँ लिखा है?`
      : `${page} says you pay ${EN_FREQUENCY[written]}${years ? `, for ${years} years` : ""}. Where is "${EN_FREQUENCY[said]}" written?`;
  }
  if (comparison) {
    const field = comparison.about as ClaimField;
    const said = quantity(field, Number(comparison.said), language);
    const written = quantity(field, Number(comparison.written), language);
    return hi ? `काग़ज़ कुछ और कहता है। ${page} ${written} लिखा है, ${said} नहीं।` : `The paper says otherwise. ${page} says ${written}, not ${said}.`;
  }
  return hi ? `काग़ज़ कुछ और कहता है। ${readOut}` : `The paper says otherwise. ${readOut}`;
}
