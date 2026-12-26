import { findFacts, type Facts } from "@/lib/facts.ts";
import { costOf, spend } from "@/lib/budget.ts";
import { tooMany, visitorOf } from "@/lib/limit.ts";
import { numbered } from "@/lib/paper.ts";
import { linesFrom } from "@/lib/shape.ts";

export const runtime = "nodejs";
export const maxDuration = 30;

/** Finds the key facts in a paper that has been read. Checks still work without them, so a failure is not fatal. */
export async function POST(request: Request) {
  if (tooMany(visitorOf(request), "paper")) return Response.json({ error: "many_pages" }, { status: 429 });
  const body = await request.text().catch(() => "");
  let found = null;
  try {
    if (body.length <= 1024 * 1024) found = linesFrom(JSON.parse(body));
  } catch {
    // Falls through to the answer below.
  }
  if (!found) return Response.json({ error: "bad_request" }, { status: 400 });
  if (!(await spend(visitorOf(request), costOf.facts(body.length), "paper"))) return Response.json({ error: "used_up" }, { status: 429 });
  const none: Facts = { numbers: [], frequency: null };
  const facts = await findFacts(numbered(found)).catch((error: Error) => {
    console.error("facts failed", error.name);
    return none;
  });
  return Response.json({ facts });
}
