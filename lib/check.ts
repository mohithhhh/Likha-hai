// The whole chain: a spoken promise in, an answer out.
import fs from "node:fs";
import { speak, type Language } from "./answer.ts";
import { readClaim, type Claim } from "./claim.ts";
import { findFacts, type Facts } from "./facts.ts";
import { askPrism } from "./judge.ts";
import { numbered, readLines, type Line } from "./paper.ts";
import { sarvam } from "./sarvam.ts";
import { translateLines } from "./translate.ts";
import { decide, type Opinion, type Verdict } from "./verdict.ts";

export type Paper = { name: string; lines: Line[]; facts: Facts };
export type Result = { said: string; claim: Claim; opinion: Opinion; verdict: Verdict; answer: string; language: Language };

// Insurance words that Saaras should listen for.
export const KEYTERMS = [
  "premium", "policy", "FD", "maturity", "lock-in", "surrender", "guaranteed", "lakh", "crore",
  "bonus", "sum assured", "nominee", "loan", "single premium", "return", "risk",
];

const VOICES: Record<Language, { code: "hi-IN" | "en-IN"; speaker: string }> = {
  hi: { code: "hi-IN", speaker: "ritu_hi_customer_warm" },
  en: { code: "en-IN", speaker: "roopa_en_conversational" },
};

/** Reads a paper once. The result can be saved and used for any number of checks. */
export async function preparePaper(file: string, name: string): Promise<Paper> {
  const lines = numbered(await readLines(fs.createReadStream(file)));
  const [facts, translated] = await Promise.all([findFacts(lines), translateLines(lines, "hi")]);
  return { name, lines: translated, facts };
}

export async function listen(audio: Parameters<ReturnType<typeof sarvam>["speechToText"]["transcribe"]>[0]["file"]) {
  const result = await sarvam().speechToText.transcribe({
    file: audio, model: "saaras:v4", mode: "codemix", language_code: "unknown", keyterms: KEYTERMS,
  });
  const text = result.transcript.trim();
  if (!text) throw new Error("No speech was heard.");
  return { text, language: (result.language_code === "en-IN" ? "en" : "hi") as Language };
}

const factLines = (facts: Facts) => [...facts.numbers, ...(facts.frequency ? [facts.frequency] : [])].map((fact) => fact.line);

export async function checkPromise(said: string, paper: Paper, language: Language): Promise<Result> {
  const claim = await readClaim(said);
  const opinion = await askPrism(claim.english, paper.lines, factLines(paper.facts));
  const verdict = decide(claim, paper.facts, opinion, paper.lines);
  // Sample papers are translated beforehand. For a visitor's own paper, translate only the line we show.
  if (language === "hi" && verdict.line && !verdict.line.translations?.hi) {
    [verdict.line] = await translateLines([verdict.line], "hi").catch(() => [verdict.line!]);
  }
  return { said, claim, opinion, verdict, answer: speak(verdict, paper.facts, language), language };
}

/** Streams the spoken answer as MP3, so it can start playing before it is finished. */
export async function say(answer: string, language: Language): Promise<ReadableStream<Uint8Array>> {
  const { code, speaker } = VOICES[language];
  const response = await sarvam().textToSpeech.convertStream({
    text: answer, model: "bulbul:v4-flash", language_code: code, speaker: speaker as never, output_audio_codec: "mp3",
  });
  const stream = response.stream();
  if (!stream) throw new Error("Bulbul returned no audio.");
  return stream as ReadableStream<Uint8Array>;
}
