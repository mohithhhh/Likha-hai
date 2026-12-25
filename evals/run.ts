// Runs a set of promises through the whole chain, as real audio, and reports accuracy and speed.
// Usage: npm run eval -- practice   or   npm run eval -- test
import fs from "node:fs";
import { checkPromise, listen, say } from "../lib/check.ts";
import { loadPaper } from "../lib/load.ts";
import { sarvam } from "../lib/sarvam.ts";
import type { Kind } from "../lib/verdict.ts";

type Item = { id: string; paper: string; lang: "hi" | "en"; expect: Kind; say: string };
const set = process.argv[2] ?? "practice";
const items: Item[] = JSON.parse(fs.readFileSync(new URL(`./${set}.json`, import.meta.url), "utf8"));
const VOICES = {
  hi: ["amit_hi_conversational", "kavya_hi_conversational", "sumit_hi_conversational"],
  en: ["dev_en_conversational", "rohan_en_recovery", "sanchita_en_companion"],
};
const folder = new URL("./audio/", import.meta.url);
fs.mkdirSync(folder, { recursive: true });
fs.mkdirSync(new URL("./results/", import.meta.url), { recursive: true });

async function clip(item: Item, index: number): Promise<URL> {
  const file = new URL(`${item.id}.wav`, folder);
  if (!fs.existsSync(file)) {
    const made = await sarvam().textToSpeech.convert({
      text: item.say, model: "bulbul:v4-flash", language_code: item.lang === "hi" ? "hi-IN" : "en-IN",
      speaker: VOICES[item.lang][index % 3] as never, output_audio_codec: "wav",
    });
    fs.writeFileSync(file, Buffer.from(made.audios.join(""), "base64"));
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
    id: item.id, paper: item.paper, promise: item.say, heard: heard.text, expected: item.expect, got: result.verdict.kind,
    reason: result.verdict.reason, line: result.verdict.line?.text ?? null, answer: result.answer,
    ms: { listen: Math.round(afterListening - start), verdict: Math.round(afterVerdict - afterListening), total: Math.round(total) },
  };
}

const results: Awaited<ReturnType<typeof run>>[] = [];
const failed: string[] = [];
const WORKERS = 3;
let next = 0;
await Promise.all(Array.from({ length: WORKERS }, async () => {
  while (next < items.length) {
    const index = next++;
    try {
      results.push(await run(items[index], index));
    } catch (error) {
      failed.push(`${items[index].id}: ${(error as Error).message}`);
    }
  }
}));
results.sort((a, b) => a.id.localeCompare(b.id));

const lies = results.filter((r) => r.expected === "conflict");
const others = results.filter((r) => r.expected !== "conflict");
const times = results.map((r) => r.ms.total).sort((a, b) => a - b);
const summary = {
  set, promises: items.length, errors: failed.length,
  correct: results.filter((r) => r.got === r.expected).length,
  liesCaught: `${lies.filter((r) => r.got === "conflict").length} of ${lies.length}`,
  falseRed: `${others.filter((r) => r.got === "conflict").length} of ${others.length}`,
  falseGreen: results.filter((r) => r.got === "agree" && r.expected !== "agree").length,
  secondsToFirstSound: { median: times[Math.floor(times.length / 2)] / 1000, worst: times[times.length - 1] / 1000 },
};
for (const r of results) {
  console.log(`${r.got === r.expected ? "ok  " : "MISS"} ${r.id} ${r.expected} -> ${r.got} (${r.reason}) ${r.ms.total}ms | ${r.heard} | ${r.answer}`);
}
for (const line of failed) console.log(`ERROR ${line}`);
console.log(summary);
fs.writeFileSync(new URL(`./results/${set}-latest.json`, import.meta.url), `${JSON.stringify({ summary, failed, results }, null, 1)}\n`);
