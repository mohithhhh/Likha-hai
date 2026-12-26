// Runs a set of promises through the whole chain, as real audio, and reports accuracy and speed.
// Usage: npm run eval -- practice   or   npm run eval -- test   or   npm run eval -- test100   or   npm run eval -- test40
import fs from "node:fs";
import { checkPromise, listen, say } from "../lib/check.ts";
import { LANGUAGES, type Language } from "../lib/lang/index.ts";
import { loadPaper } from "../lib/load.ts";
import { sarvam } from "../lib/sarvam.ts";
import type { Kind } from "../lib/verdict.ts";

type Item = { id: string; paper: string; lang: Language; expect: Kind; say: string; noise?: boolean; lines?: string[] };
const set = process.argv[2] ?? "practice";
const items: Item[] = JSON.parse(fs.readFileSync(new URL(`./${set}.json`, import.meta.url), "utf8"));
const VOICES = {
  hi: ["amit_hi_conversational", "kavya_hi_conversational", "sumit_hi_conversational"],
  en: ["dev_en_conversational", "rohan_en_recovery", "sanchita_en_companion"],
};
// The 100-promise and 40-promise tests use ten other voices, five in each language.
const MORE_VOICES = {
  hi: ["aditya_hi_sales", "aparna_hi_customer", "manan_hi_conversational", "ishita_hi_banking", "kabir_hi_conversational"],
  en: ["dev_en_recovery", "neha_en_customer", "amelia_en_conversational", "deven_en_conversation", "aparna_en_companion"],
};
// The other languages use voices that the app itself never answers with.
const NEW_VOICES: Partial<Record<Language, string[]>> = {
  bn: ["arnab_bn_conversation"],
  mr: ["nilesh_mr_conversation", "ritu_mr_insurance"],
  te: ["pooja_te_conversation", "tarun_te_narration"],
  ta: ["vijay_ta_narration", "aravind_ta_ads"],
  kn: ["chetan_kn_conversation", "suchitra_kn_narration"],
};
const LOUDER = 10 ** (10 / 20); // Speech is 10 dB louder than the noise.

/** Adds a steady room rumble and hiss to a 16-bit WAV. The same every time. */
function withNoise(wav: Buffer): Buffer {
  const start = wav.indexOf("data") + 8;
  const count = Math.floor((wav.length - start) / 2);
  let seed = 7;
  let low = 0;
  let speech = 0;
  let hum = 0;
  const noise = new Float64Array(count);
  for (let i = 0; i < count; i++) {
    seed = (seed * 48271) % 2147483647;
    const white = (seed / 2147483647) * 2 - 1;
    low = 0.97 * low + 0.1 * white;
    noise[i] = low + 0.15 * white;
    hum += noise[i] ** 2;
    speech += wav.readInt16LE(start + i * 2) ** 2;
  }
  const gain = Math.sqrt(speech / hum) / LOUDER;
  const out = Buffer.from(wav);
  for (let i = 0; i < count; i++) {
    const sample = Math.round(wav.readInt16LE(start + i * 2) + noise[i] * gain);
    out.writeInt16LE(Math.max(-32768, Math.min(32767, sample)), start + i * 2);
  }
  return out;
}

const folder = new URL("./audio/", import.meta.url);
fs.mkdirSync(folder, { recursive: true });
fs.mkdirSync(new URL("./results/", import.meta.url), { recursive: true });

function voiceFor({ lang }: Item, index: number): string {
  const others = NEW_VOICES[lang];
  if (others) return others[index % others.length];
  const language = lang as "hi" | "en";
  return ["test100", "test40"].includes(set) ? MORE_VOICES[language][Math.floor(index / 2) % 5] : VOICES[language][index % 3];
}

async function clip(item: Item, index: number): Promise<URL> {
  const file = new URL(`${item.id}.wav`, folder);
  if (!fs.existsSync(file)) {
    const made = await sarvam().textToSpeech.convert({
      text: item.say, model: "bulbul:v4-flash", language_code: LANGUAGES[item.lang].code as never,
      speaker: voiceFor(item, index) as never, output_audio_codec: "wav",
    });
    const wav = Buffer.from(made.audios.join(""), "base64");
    fs.writeFileSync(file, item.noise ? withNoise(wav) : wav);
  }
  return file;
}

async function run(item: Item, index: number) {
  const file = await clip(item, index);
  const paper = loadPaper(item.paper);
  const start = performance.now();
  const heard = await listen(fs.createReadStream(file));
  const afterListening = performance.now();
  const result = await checkPromise(heard.text, paper, heard.language);
  const afterVerdict = performance.now();
  const reader = (await say(result.answer, heard.language)).getReader();
  await reader.read();
  const total = performance.now() - start;
  await reader.cancel();
  return {
    id: item.id, paper: item.paper, noise: item.noise ?? false, promise: item.say, heard: heard.text, expected: item.expect, got: result.verdict.kind,
    reason: result.verdict.reason, line: result.verdict.line?.text ?? null,
    ...(item.lines?.length && result.verdict.line ? { rightLine: item.lines.includes(result.verdict.line.id) } : {}), answer: result.answer,
    ms: { listen: Math.round(afterListening - start), verdict: Math.round(afterVerdict - afterListening), total: Math.round(total) },
  };
}

const results: Awaited<ReturnType<typeof run>>[] = [];
const failed: string[] = [];
const again: number[] = [];
const WORKERS = Number(process.env.WORKERS ?? 3);
let next = 0;
await Promise.all(Array.from({ length: WORKERS }, async () => {
  while (next < items.length) {
    const index = next++;
    try {
      results.push(await run(items[index], index));
    } catch (error) {
      if (error instanceof Error && error.name === "TooManyRequestsError") again.push(index);
      else failed.push(`${items[index].id}: ${(error as Error).message}`);
    }
  }
}));
// Sarvam limits requests a minute. Clips stopped by that limit get one more try, one at a time.
if (again.length) await new Promise((done) => setTimeout(done, 20_000));
const retried = again.map((index) => items[index].id);
for (const index of again) {
  try {
    results.push(await run(items[index], index));
  } catch (error) {
    failed.push(`${items[index].id}: ${(error as Error).message}`);
  }
}
results.sort((a, b) => a.id.localeCompare(b.id));

const lies = results.filter((r) => r.expected === "conflict");
const others = results.filter((r) => r.expected !== "conflict");
const times = results.map((r) => r.ms.total).sort((a, b) => a - b);
const summary = {
  set, promises: items.length, errors: failed.length, retried,
  correct: results.filter((r) => r.got === r.expected).length,
  liesCaught: `${lies.filter((r) => r.got === "conflict").length} of ${lies.length}`,
  falseRed: `${others.filter((r) => r.got === "conflict").length} of ${others.length}`,
  falseGreen: results.filter((r) => r.got === "agree" && r.expected !== "agree").length,
  secondsToFirstSound: { median: times[Math.floor(times.length / 2)] / 1000, worst: times[times.length - 1] / 1000 },
};
const share = (some: typeof results) => `${some.filter((r) => r.got === r.expected).length} of ${some.length}`;
const groups = {
  byPaper: Object.fromEntries([...new Set(results.map((r) => r.paper))].map((paper) => [paper, share(results.filter((r) => r.paper === paper))])),
  rightLine: `${results.filter((r) => r.rightLine).length} of ${results.filter((r) => r.rightLine !== undefined).length}`,
  withNoise: share(results.filter((r) => r.noise)),
  withoutNoise: share(results.filter((r) => !r.noise)),
};
for (const r of results) {
  console.log(`${r.got === r.expected ? "ok  " : "MISS"} ${r.id} ${r.expected} -> ${r.got} (${r.reason}) ${r.rightLine === false ? "WRONG LINE " : ""}${r.ms.total}ms | ${r.heard} | ${r.answer}`);
}
for (const line of failed) console.log(`ERROR ${line}`);
console.log(summary, groups);
fs.writeFileSync(new URL(`./results/${set}-latest.json`, import.meta.url), `${JSON.stringify({ summary, groups, failed, results }, null, 1)}\n`);
