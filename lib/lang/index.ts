import type { Words } from "./shape.ts";
import { bn } from "./bn.ts";
import { en } from "./en.ts";
import { hi } from "./hi.ts";
import { kn } from "./kn.ts";
import { mr } from "./mr.ts";
import { ta } from "./ta.ts";
import { te } from "./te.ts";

/** To add a language: write its file, then add it to these two lists. */
export const WORDS = { hi, en, bn, mr, te, ta, kn } satisfies Record<string, Words> as Record<Language, Words>;

export const LANGUAGES = {
  hi: { name: "हिन्दी", english: "Hindi", code: "hi-IN", speaker: "ritu_hi_customer_warm", script: /\p{Script=Devanagari}/u },
  en: { name: "English", english: "English", code: "en-IN", speaker: "roopa_en_conversational", script: /\p{Script=Latin}/u },
  bn: { name: "বাংলা", english: "Bengali", code: "bn-IN", speaker: "roopa_bn_conversational", script: /\p{Script=Bengali}/u },
  mr: { name: "मराठी", english: "Marathi", code: "mr-IN", speaker: "ishita_mr_conversational", script: /\p{Script=Devanagari}/u },
  te: { name: "తెలుగు", english: "Telugu", code: "te-IN", speaker: "kavitha_te_conversation", script: /\p{Script=Telugu}/u },
  ta: { name: "தமிழ்", english: "Tamil", code: "ta-IN", speaker: "gokul_ta_narration", script: /\p{Script=Tamil}/u },
  kn: { name: "ಕನ್ನಡ", english: "Kannada", code: "kn-IN", speaker: "chaitra_kn_conversation", script: /\p{Script=Kannada}/u },
} as const;

export type Language = keyof typeof LANGUAGES;
export const ALL_LANGUAGES = Object.keys(LANGUAGES) as Language[];
export const isLanguage = (value: unknown): value is Language => typeof value === "string" && Object.hasOwn(LANGUAGES, value);

/** Names the language in the AI's instructions. Hindi and English keep the exact wording they were tested with. */
export function forLanguageOf(said: string, instructions: string): string {
  const other = ALL_LANGUAGES.find((language) => !["hi", "en", "mr"].includes(language) && LANGUAGES[language].script.test(said));
  return other ? instructions.replace("Hindi, English or a mix", `${LANGUAGES[other].english}, English or a mix`) : instructions;
}
