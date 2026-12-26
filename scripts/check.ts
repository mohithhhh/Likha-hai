// Checks one promise against a prepared paper, and saves the spoken answer.
// Usage: npm run check -- suraksha-bachat "बस एक बार पैसा देना है"
//        npm run check -- suraksha-bachat samples/audio/pay-once-hi.wav
import fs from "node:fs";
import { checkPromise, listen, say } from "../lib/check.ts";
import { ALL_LANGUAGES, LANGUAGES } from "../lib/lang/index.ts";
import { loadPaper } from "../lib/load.ts";
import { shortRupees } from "../lib/numbers.ts";

const [name, input] = process.argv.slice(2);
if (!name || !input) {
  console.error('Usage: npm run check -- <paper name> <"promise" or audio file>');
  process.exit(1);
}
const LABELS = {
  agree: "🟢 The paper agrees",
  conflict: "🔴 The paper says otherwise",
  conditional: "🟡 There's a catch",
  not_found: "⚪ Not written here",
};

const paper = loadPaper(name);
const heard = fs.existsSync(input)
  ? await listen(fs.createReadStream(input))
  : { text: input, language: ALL_LANGUAGES.find((language) => language !== "en" && LANGUAGES[language].script.test(input)) ?? ("en" as const) };
const { verdict, answer, language } = await checkPromise(heard.text, paper, heard.language);

console.log(`We heard:  ${heard.text}`);
console.log(`Answer:    ${verdict.kind === "not_found" && verdict.reason === "unsure" ? "⚪ Can't confirm this" : LABELS[verdict.kind]}`);
if (verdict.line) console.log(`Page ${verdict.line.page}:    "${verdict.line.text}"`);
if (verdict.stamp) console.log(`SAID ${shortRupees(verdict.stamp.said)}.  WRITTEN ${shortRupees(verdict.stamp.written)}.`);
console.log(`Spoken:    ${answer}`);
fs.writeFileSync("answer.mp3", Buffer.from(await new Response(await say(answer, language)).arrayBuffer()));
console.log("Saved:     answer.mp3");
