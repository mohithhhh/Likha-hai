// Reads a policy with Document AI and saves the lines and facts next to it.
// Usage: npm run prepare-paper -- samples/policies/suraksha-bachat.pdf
import fs from "node:fs";
import path from "node:path";
import { ALL_LANGUAGES } from "../lib/lang/index.ts";
import { preparePaper } from "../lib/check.ts";

const file = process.argv[2];
if (!file || !fs.existsSync(file)) {
  console.error("Usage: npm run prepare-paper -- path/to/policy.pdf");
  process.exit(1);
}
const { name, dir } = path.parse(file);
const paper = await preparePaper(file, name);
fs.writeFileSync(path.join(dir, `${name}.json`), `${JSON.stringify(paper, null, 1)}\n`);
const untranslated = paper.lines.filter((line) => !line.heading && ALL_LANGUAGES.some((language) => language !== "en" && !line.translations?.[language])).length;
console.log(`${name}: ${paper.lines.length} lines, ${paper.facts.numbers.length} number facts, paid ${paper.facts.frequency?.value ?? "unknown"}, ${untranslated} lines with a translation missing`);
