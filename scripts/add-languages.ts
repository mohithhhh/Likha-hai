// Adds the missing translations to papers that are already prepared, after a language is added in lib/lang.
// Usage: npm run add-languages -- samples/policies/suraksha-bachat.json
import fs from "node:fs";
import type { Paper } from "../lib/check.ts";
import { ALL_LANGUAGES } from "../lib/lang/index.ts";
import { translateLines } from "../lib/translate.ts";

for (const file of process.argv.slice(2)) {
  const paper = JSON.parse(fs.readFileSync(file, "utf8")) as Paper;
  for (const language of ALL_LANGUAGES) {
    if (language === "en") continue;
    // A few lines fail the number check the first time, so they get more tries.
    for (let tries = 0; tries < 4; tries++) {
      const missing = paper.lines.filter((line) => !line.heading && !line.translations?.[language]);
      if (missing.length === 0) break;
      const done = new Map((await translateLines(missing, language)).map((line) => [line.id, line]));
      paper.lines = paper.lines.map((line) => done.get(line.id) ?? line);
    }
    const left = paper.lines.filter((line) => !line.heading && !line.translations?.[language]).map((line) => line.id);
    console.log(`${paper.name} ${language}: ${left.length} lines without a safe translation ${left.join(" ")}`);
  }
  fs.writeFileSync(file, `${JSON.stringify(paper, null, 1)}\n`);
}
