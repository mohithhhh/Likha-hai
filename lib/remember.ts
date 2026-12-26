// Remembers answers about the two sample policies for a day, so the same promise isn't paid for twice.
// The promise itself is never stored: only a one-way fingerprint of it, and an answer that quotes the sample.
import { createHash } from "node:crypto";
import { getCache, waitUntil } from "@vercel/functions";
import type { Reply } from "./reply.ts";

type Remembered = Omit<Reply, "said" | "audio">;
const DAY = 24 * 60 * 60;
// A new version of the app starts fresh, because its rules may answer differently.
const cache = () => getCache({ namespace: `likha-hai-answers-${process.env.VERCEL_GIT_COMMIT_SHA ?? "local"}` });

export function fingerprint(paper: string, language: string, said: string): string {
  const plain = said.normalize("NFC").toLowerCase().replace(/[^\p{L}\p{M}\p{N}%₹]+/gu, " ").trim();
  return createHash("sha256").update(JSON.stringify([paper, language, plain])).digest("base64url");
}

export async function recall(key: string): Promise<Remembered | null> {
  try {
    return ((await cache().get(key)) as Remembered | null | undefined) ?? null;
  } catch {
    return null;
  }
}

export function remember(key: string, { said: _said, audio: _audio, ...answer }: Reply) {
  // "I can't confirm this" is worth another try, so it isn't kept.
  if (answer.unsure) return;
  waitUntil(Promise.resolve(cache().set(key, answer, { ttl: DAY })).catch(() => {}));
}
