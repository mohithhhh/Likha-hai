// Sends a clip of up to 30 seconds to Saaras and prints what it heard.
// Usage: npm run hear -- path/to/clip.wav [language-code]
import fs from "node:fs";
import { createClient, fail } from "./client.mjs";

// Insurance words that Saaras should listen for.
const KEYTERMS = ["premium", "policy", "FD", "maturity", "lock-in", "surrender", "guaranteed", "lakh"];

const [file, language = "unknown"] = process.argv.slice(2);
if (!file || !fs.existsSync(file)) {
  console.error(file ? `File not found: ${file}` : "Usage: npm run hear -- path/to/clip.wav [language-code]");
  process.exit(1);
}

const client = createClient();
const started = performance.now();
try {
  const result = await client.speechToText.transcribe({
    file: fs.createReadStream(file),
    model: "saaras:v4",
    mode: "codemix",
    language_code: language,
    keyterms: KEYTERMS,
  });
  console.log(`Heard:    ${result.transcript}`);
  console.log(`Language: ${result.language_code ?? "not detected"}`);
  console.log(`Time:     ${((performance.now() - started) / 1000).toFixed(2)}s`);
} catch (error) {
  fail(error);
}
