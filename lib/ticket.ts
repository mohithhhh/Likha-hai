// The browser plays the answer from a link. The link is signed, so nobody can use the
// server to speak text that did not come from a check.
import { createHmac, timingSafeEqual } from "node:crypto";
import type { Language } from "./answer.ts";

function sign(body: string): string {
  const key = process.env.SARVAM_API_KEY;
  if (!key) throw new Error("SARVAM_API_KEY is missing.");
  return createHmac("sha256", `likha-hai-speech:${key}`).update(body).digest("base64url");
}

export function makeTicket(answer: string, language: Language): string {
  const body = Buffer.from(JSON.stringify([answer, language])).toString("base64url");
  return `${body}.${sign(body)}`;
}

export function readTicket(ticket: string): { answer: string; language: Language } | null {
  const [body = "", signature = ""] = ticket.split(".");
  const expected = Buffer.from(sign(body));
  const given = Buffer.from(signature);
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return null;
  const [answer, language] = JSON.parse(Buffer.from(body, "base64url").toString("utf8")) as [string, Language];
  return { answer, language };
}
