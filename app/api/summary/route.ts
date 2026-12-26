import type { Language } from "@/lib/answer.ts";
import { tooMany, visitorOf } from "@/lib/limit.ts";
import { MOST_PROMISES, sumUp } from "@/lib/pitch.ts";
import { makeTicket, readTicket } from "@/lib/ticket.ts";

export const runtime = "nodejs";

/** Makes the spoken summary of a pitch. It only accepts answers that this server signed, so it can't be made to say anything else. */
export async function POST(request: Request) {
  if (tooMany(visitorOf(request), "speak")) return Response.json({ error: "slow_down" }, { status: 429 });
  const bad = () => Response.json({ error: "bad_request" }, { status: 400 });
  try {
    const { tickets } = (await request.json()) as { tickets?: unknown };
    if (!Array.isArray(tickets) || tickets.length < 2 || tickets.length > MOST_PROMISES) return bad();
    const items = tickets.map((ticket) => readTicket(String(ticket)));
    const language = items[0]?.language as Language;
    if (!items.every((item) => item?.kind && item.language === language)) return bad();
    const answer = sumUp(items.map((item) => ({ kind: item!.kind!, answer: item!.answer })), language);
    return Response.json({ answer, audio: `/api/speak?t=${makeTicket(answer, language, items.every((item) => item!.sample))}` });
  } catch {
    return bad();
  }
}
