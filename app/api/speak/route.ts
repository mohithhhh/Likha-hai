import { say } from "@/lib/check.ts";
import { readTicket } from "@/lib/ticket.ts";

export const runtime = "nodejs";
export const maxDuration = 30;

export async function GET(request: Request) {
  const ticket = readTicket(new URL(request.url).searchParams.get("t") ?? "");
  if (!ticket) return new Response("Invalid link", { status: 403 });
  try {
    const audio = await say(ticket.answer, ticket.language);
    // The browser keeps the clip, so "Play again" costs nothing.
    return new Response(audio, { headers: { "Content-Type": "audio/mpeg", "Cache-Control": "private, max-age=3600" } });
  } catch (error) {
    console.error("speak failed", (error as Error).message);
    return new Response("Audio is not available", { status: 502 });
  }
}
