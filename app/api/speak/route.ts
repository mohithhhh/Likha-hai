import { say } from "@/lib/check.ts";
import { costOf, spend } from "@/lib/budget.ts";
import { tooMany, visitorOf } from "@/lib/limit.ts";
import { readTicket } from "@/lib/ticket.ts";

export const runtime = "nodejs";
export const maxDuration = 30;

export async function GET(request: Request) {
  const ticket = readTicket(new URL(request.url).searchParams.get("t") ?? "");
  if (!ticket) return new Response("Invalid link", { status: 403 });
  const visitor = visitorOf(request);
  if (tooMany(visitor, "speak") || !(await spend(visitor, costOf.speak(ticket.answer.length)))) {
    return new Response("Too many requests", { status: 429 });
  }
  try {
    const audio = await say(ticket.answer, ticket.language);
    // The browser keeps the clip, so "Play again" costs nothing. Clips about the sample policies are also kept
    // by Vercel for a day and shared. Clips about a visitor's own policy never are.
    const keep = ticket.sample ? "public, max-age=3600, s-maxage=86400" : "private, max-age=3600";
    return new Response(audio, { headers: { "Content-Type": "audio/mpeg", "Cache-Control": keep } });
  } catch (error) {
    console.error("speak failed", (error as Error).message);
    return new Response("Audio is not available", { status: 502 });
  }
}
