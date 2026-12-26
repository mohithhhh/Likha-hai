// Saves the answers to the suggested promises, with audio, so they work even without the API.
// Usage: npm run save-answers
import fs from "node:fs";
import type { Language } from "../lib/answer.ts";
import { checkPromise, say } from "../lib/check.ts";
import { loadPaper } from "../lib/load.ts";
import { toReply, type Reply } from "../lib/reply.ts";
import { sumUp } from "../lib/pitch.ts";
import { readyMade, SAMPLES } from "../lib/samples.ts";

const saved: Record<string, Reply> = {};
const jobs = SAMPLES.flatMap((sample) =>
  readyMade(sample).flatMap((suggestion) => (["hi", "en"] as Language[]).map((language) => ({ sample, suggestion, language }))),
);
const folder = new URL("../public/saved/", import.meta.url);
fs.mkdirSync(folder, { recursive: true });
await Promise.all(
  Array.from({ length: 4 }, async () => {
    for (let job = jobs.shift(); job; job = jobs.shift()) {
      const { sample, suggestion, language } = job;
      const key = `${suggestion.id}-${language}`;
      const result = await checkPromise(suggestion.text[language], loadPaper(sample.id), language);
      fs.writeFileSync(new URL(`${key}.mp3`, folder), Buffer.from(await new Response(await say(result.answer, language)).arrayBuffer()));
      saved[key] = toReply(result, `/saved/${key}.mp3`);
      console.log(`${key}: ${result.verdict.kind} | ${result.answer}`);
    }
  }),
);
const pitches: Record<string, { answer: string; audio: string }> = {};
for (const { pitch } of SAMPLES) {
  for (const language of ["hi", "en"] as Language[]) {
    const key = `${pitch.id}-${language}`;
    const answer = sumUp(pitch.parts.map(({ id }) => saved[`${id}-${language}`]), language);
    fs.writeFileSync(new URL(`${key}.mp3`, folder), Buffer.from(await new Response(await say(answer, language)).arrayBuffer()));
    pitches[key] = { answer, audio: `/saved/${key}.mp3` };
    console.log(`${key}: ${answer}`);
  }
}
fs.writeFileSync(new URL("../lib/saved-pitches.json", import.meta.url), `${JSON.stringify(pitches, null, 1)}\n`);
const sorted = Object.fromEntries(Object.entries(saved).sort(([a], [b]) => a.localeCompare(b)));
fs.writeFileSync(new URL("../lib/saved.json", import.meta.url), `${JSON.stringify(sorted, null, 1)}\n`);
