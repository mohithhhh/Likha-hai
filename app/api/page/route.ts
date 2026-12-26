import { readLines } from "@/lib/paper.ts";
import { costOf, spend } from "@/lib/budget.ts";
import { tooMany, visitorOf } from "@/lib/limit.ts";

export const runtime = "nodejs";
export const maxDuration = 60;

const MAX_IMAGE = 4 * 1024 * 1024;
const problem = (code: string, status: number) => Response.json({ error: code }, { status });

/** Reads one photographed or scanned page. Nothing is kept here. */
export async function POST(request: Request) {
  if (tooMany(visitorOf(request), "page")) return problem("many_pages", 429);
  let image: FormDataEntryValue | null;
  try {
    image = (await request.formData()).get("image");
  } catch {
    return problem("bad_request", 400);
  }
  if (!(image instanceof File) || image.size > MAX_IMAGE) return problem("bad_request", 400);
  const start = new Uint8Array(await image.slice(0, 3).arrayBuffer());
  if (start[0] !== 0xff || start[1] !== 0xd8 || start[2] !== 0xff) return problem("bad_request", 400);
  if (!(await spend(visitorOf(request), costOf.page(), "paper"))) return problem("used_up", 429);
  try {
    return Response.json({ lines: await readLines(new File([image], "page.jpg", { type: "image/jpeg" }), 50_000) });
  } catch (error) {
    const status = (error as { statusCode?: number }).statusCode;
    // Only the kind of error is logged, never anything from the paper.
    console.error("page failed", status ?? (error as Error).name);
    if (status === 402 || status === 403 || !process.env.SARVAM_API_KEY) return problem("offline", 503);
    if (status === 429) return problem("busy", 429);
    return problem("unreadable", 502);
  }
}
