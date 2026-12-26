// Runs whole sales pitches as audio: listens, splits them into promises, and checks each one.
// Usage: npm run eval-pitch            Add "pitches2" for the second set, or "singles" to test that single promises are not split.
import fs from "node:fs";
import { checkPromise, listen } from "../lib/check.ts";
import { loadPaper } from "../lib/load.ts";
import { splitPitch } from "../lib/pitch.ts";
import { sarvam } from "../lib/sarvam.ts";
import type { Kind } from "../lib/verdict.ts";

const file = (name: string) => new URL(name, import.meta.url);
const read = (name: string) => JSON.parse(fs.readFileSync(file(name), "utf8"));
/** Sarvam limits requests a minute, so a refused call waits and tries again. */
async function patiently<T>(work: () => Promise<T>): Promise<T> {
  for (let tries = 0; ; tries++) {
    try {
      return await work();
    } catch (error) {
      if ((error as Error).name !== "TooManyRequestsError" || tries >= 5) throw error;
      await new Promise((done) => setTimeout(done, 8000));
    }
  }
}
async function each<T>(items: T[], workers: number, work: (item: T, index: number) => Promise<void>) {
  let next = 0;
  await Promise.all(Array.from({ length: workers }, async () => {
    while (next < items.length) {
      const index = next++;
      await work(items[index], index);
    }
  }));
}

const set = process.argv[2] ?? "pitches";
if (set === "singles") {
  const singles: { id: string; say: string }[] = ["practice", "test", "test100", "test40"].flatMap((name) => read(`./${name}.json`));
  const split: string[] = [];
  let failed = 0;
  await each(singles, 2, async ({ id, say }) => {
    try {
      const parts = await patiently(() => splitPitch(say));
      if (parts.length > 1) split.push(`${id}: ${parts.join("  |  ")}`);
    } catch {
      failed++;
    }
  });
  console.log(split.join("\n"));
  console.log({ singles: singles.length, split: split.length, failed });
} else {
  type Pitch = { id: string; paper: string; lang: "hi" | "en"; say: string; promises: { has: string; expect: Kind }[] };
  const pitches: Pitch[] = read(`./${set}.json`);
  const VOICES = { hi: ["amit_hi_conversational", "kavya_hi_conversational", "aditya_hi_sales"], en: ["dev_en_conversational", "neha_en_customer", "deven_en_conversation"] };
  fs.mkdirSync(file("./audio/"), { recursive: true });
  const results: object[] = [];
  const total = { promises: 0, found: 0, correct: 0, extra: 0, wronglyRed: 0, wronglyGreen: 0, lies: 0, liesCaught: 0 };
  await each(pitches, 2, async (pitch, index) => {
    const clip = file(`./audio/${pitch.id}.wav`);
    if (!fs.existsSync(clip)) {
      const made = await sarvam().textToSpeech.convert({
        text: pitch.say, model: "bulbul:v4-flash", language_code: pitch.lang === "hi" ? "hi-IN" : "en-IN",
        speaker: VOICES[pitch.lang][index % 3] as never, output_audio_codec: "wav",
      });
      fs.writeFileSync(clip, Buffer.from(made.audios.join(""), "base64"));
    }
    const { text } = await patiently(() => listen(fs.createReadStream(clip)));
    const parts = await patiently(() => splitPitch(text));
    const paper = loadPaper(pitch.paper);
    const got: { said: string; kind: Kind; line: string | null }[] = [];
    for (const said of parts) {
      const { verdict } = await patiently(() => checkPromise(said, paper, pitch.lang));
      got.push({ said, kind: verdict.kind, line: verdict.line?.text ?? null });
    }
    const left = [...got];
    const checked = pitch.promises.map(({ has, expect }) => {
      const at = left.findIndex((item) => new RegExp(has, "i").test(item.said));
      const [match] = at < 0 ? [] : left.splice(at, 1);
      total.promises++;
      if (match) total.found++;
      if (match?.kind === expect) total.correct++;
      if (expect === "conflict") total.lies++;
      if (expect === "conflict" && match?.kind === "conflict") total.liesCaught++;
      if (expect !== "conflict" && match?.kind === "conflict") total.wronglyRed++;
      if (expect !== "agree" && match?.kind === "agree") total.wronglyGreen++;
      return { has, expect, got: match?.kind ?? "missing", said: match?.said ?? null, line: match?.line ?? null };
    });
    total.extra += left.length;
    results.push({ id: pitch.id, heard: text, checked, extra: left });
    console.log(`${pitch.id} ${text}`);
    for (const item of checked) console.log(`   ${item.expect === item.got ? "ok  " : "MISS"} ${item.expect} -> ${item.got} | ${item.said} | ${item.line ?? ""}`);
    for (const item of left) console.log(`   EXTRA ${item.kind} | ${item.said}`);
  });
  console.log(total);
  results.sort((a, b) => (a as { id: string }).id.localeCompare((b as { id: string }).id));
  fs.writeFileSync(file(`./results/${set}-latest.json`), `${JSON.stringify({ total, results }, null, 1)}\n`);
}
