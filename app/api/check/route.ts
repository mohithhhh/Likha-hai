import { checkPromise, listen, type Paper } from "@/lib/check.ts";
import type { Language } from "@/lib/answer.ts";
import { toReply } from "@/lib/reply.ts";
import { isPaperId, type PaperId } from "@/lib/samples.ts";
import { makeTicket } from "@/lib/ticket.ts";
import { paperFrom } from "@/lib/shape.ts";
import { costOf, spend } from "@/lib/budget.ts";
import { tooMany, visitorOf } from "@/lib/limit.ts";
import { fingerprint, recall, remember } from "@/lib/remember.ts";
import ekNivesh from "@/samples/policies/ek-nivesh.json";
import surakshaBachat from "@/samples/policies/suraksha-bachat.json";

export const runtime = "nodejs";
export const maxDuration = 30;

const PAPERS: Record<PaperId, Paper> = {
  "ek-nivesh": ekNivesh as unknown as Paper,
  "suraksha-bachat": surakshaBachat as unknown as Paper,
};
const MAX_AUDIO = 3 * 1024 * 1024;
const MAX_TEXT = 300;

const MAX_PAPER = 1024 * 1024;

const problem = (code: string, status: number) => Response.json({ error: code }, { status });

export async function POST(request: Request) {
  const visitor = visitorOf(request);
  if (tooMany(visitor)) return problem("slow_down", 429);
  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return problem("bad_request", 400);
  }
  const paperId = form.get("paper");
  // A visitor's own paper is never stored here, so the browser sends its text along with each check.
  const own = form.get("own");
  const paper = isPaperId(paperId) ? PAPERS[paperId] : typeof own === "string" && own.length <= MAX_PAPER ? paperFrom(own) : null;
  const language: Language = form.get("language") === "en" ? "en" : "hi";
  const text = form.get("text");
  const audio = form.get("audio");
  if (!paper) return problem("bad_request", 400);
  const sample = isPaperId(paperId);
  const papersize = sample ? 0 : (own as string).length;

  try {
    let said: string;
    if (audio instanceof File) {
      if (audio.size > MAX_AUDIO) return problem("too_long", 413);
      if (audio.size < 1000) return problem("no_speech", 422);
      if (!(await spend(visitor, costOf.check(audio.size, papersize)))) return problem("used_up", 429);
      said = (await listen(audio)).text;
    } else {
      said = typeof text === "string" ? text.trim().slice(0, MAX_TEXT) : "";
    }
    if (!said) return problem("no_speech", 422);
    const link = (answer: string) => `/api/speak?t=${makeTicket(answer, language, sample)}`;
    const key = sample ? fingerprint(paperId, language, said) : null;
    const known = key && (await recall(key));
    if (known) return Response.json({ ...known, said, audio: link(known.answer) });
    if (!(audio instanceof File) && !(await spend(visitor, costOf.check(0, papersize)))) return problem("used_up", 429);
    const result = await checkPromise(said, paper, language);
    const reply = toReply(result, link(result.answer));
    if (key) remember(key, reply);
    return Response.json(reply);
  } catch (error) {
    const status = (error as { statusCode?: number }).statusCode;
    const message = (error as Error).message;
    if (message === "No speech was heard.") return problem("no_speech", 422);
    console.error("check failed", status ?? "", message);
    if (status === 402 || status === 403 || !process.env.SARVAM_API_KEY) return problem("offline", 503);
    if (status === 429) return problem("busy", 429);
    return problem("failed", 502);
  }
}
