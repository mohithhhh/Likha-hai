import { SarvamAIClient } from "sarvamai";

export function createClient() {
  const apiSubscriptionKey = process.env.SARVAM_API_KEY;
  if (!apiSubscriptionKey) {
    console.error("SARVAM_API_KEY is missing. Copy .env.example to .env and add your key.");
    process.exit(1);
  }
  return new SarvamAIClient({ apiSubscriptionKey });
}

export function fail(error) {
  console.error(`Sarvam request failed${error.statusCode ? ` (${error.statusCode})` : ""}: ${error.message}`);
  process.exit(1);
}
