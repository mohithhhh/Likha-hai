// Speaks a line with Bulbul and saves it as a WAV file.
// Usage: npm run say -- "text" output.wav [language-code]
import fs from "node:fs";
import { createClient, fail } from "./client.mjs";

const [text, output, language = "hi-IN"] = process.argv.slice(2);
if (!text || !output) {
  console.error('Usage: npm run say -- "text" output.wav [language-code]');
  process.exit(1);
}

const client = createClient();
try {
  const result = await client.textToSpeech.convert({
    text,
    model: "bulbul:v4-flash",
    language_code: language,
    output_audio_codec: "wav",
  });
  fs.writeFileSync(output, Buffer.from(result.audios.join(""), "base64"));
  console.log(`Saved ${output}`);
} catch (error) {
  fail(error);
}
