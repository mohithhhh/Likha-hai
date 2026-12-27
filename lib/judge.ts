// Asks Sarvam Prism how the paper relates to the promise, and which line decides it.
import { partsOf } from "./facts.ts";
import type { Line } from "./paper.ts";
import { sarvam } from "./sarvam.ts";
import type { Opinion } from "./verdict.ts";

// Prism takes up to 255 options and 32,768 tokens a question. The text counts twice: once as the paper, once as options.
const MOST_LINES = 200;
const MOST_CHARACTERS = 24_000;
const FINALISTS = 8;

const LINE_QUESTION = "Which single line of the policy document most directly confirms, contradicts or limits the seller's promise?";
/** A line that names a charge and its amount: "Fund management charge: 1.35% a year". */
export const isCharge = (text: string) => /\b(charges?|fees?)\b[^.]*:.*(%|\bRs\b|₹)/i.test(text);

const optionsOf = (lines: Line[]) => Object.fromEntries(lines.filter((line) => !line.heading).map((line) => [line.id, line.text]));
const stateOf = (claim: string, lines: Line[]) => ({ policy_document: lines.map((line) => `${line.id}: ${line.text}`), sellers_promise: claim });

/** For a long paper: finds the few lines of each part that matter, so the final question fits. */
async function shortlist(claim: string, lines: Line[], always: string[]): Promise<Line[]> {
  const parts = partsOf(lines, MOST_CHARACTERS, MOST_LINES);
  if (parts.length === 1) return lines;
  const chosen = new Set(always);
  await Promise.all(
    parts.map(async (part) => {
      const options = optionsOf(part);
      if (Object.keys(options).length <= FINALISTS) return Object.keys(options).forEach((id) => chosen.add(id));
      const response = await sarvam().decisions.create({
        model: "sarvam-prism",
        state: stateOf(claim, part),
        questions: { line: { type: "choice", instructions: LINE_QUESTION, criteria: options } },
      });
      const { probabilities } = response.answers.line as { probabilities: Record<string, number> };
      Object.entries(probabilities).sort((a, b) => b[1] - a[1]).slice(0, FINALISTS).forEach(([id]) => chosen.add(id));
    }),
  );
  // Keep the heading above each chosen line, because it says what the line is about.
  lines.forEach((line, index) => {
    if (line.heading || !chosen.has(line.id)) return;
    for (let i = index - 1; i >= 0; i--) if (lines[i].heading) return void chosen.add(lines[i].id);
  });
  return lines.filter((line) => chosen.has(line.id));
}

/** `always` lists lines that must stay in view, such as the ones that hold the key facts. */
export async function askPrism(claim: string, paper: Line[], always: string[] = []): Promise<Opinion> {
  const lines = await shortlist(claim, paper, always);
  const response = await sarvam().decisions.create({
    model: "sarvam-prism",
    state: stateOf(claim, lines),
    questions: {
      relation: {
        type: "choice",
        instructions:
          "Compare the seller's promise with the policy document. Use only what the document says. How does the document relate to the promise?",
        criteria: {
          agree: "The document clearly states the same thing as the promise",
          conflict: "The document clearly states something that makes the promise false",
          conditional: "The document allows what is promised, but only with a condition, limit, charge or uncertainty that the promise leaves out",
          not_found: "The document does not say anything about what is promised",
        },
      },
      line: {
        type: "choice",
        instructions: LINE_QUESTION,
        criteria: optionsOf(lines),
      },
    },
  });
  const relation = response.answers.relation as { probabilities: Record<string, number> };
  const line = response.answers.line as { choice: string; probabilities: Record<string, number> };
  const charges = lines.filter((item) => isCharge(item.text));
  const together = charges.some((item) => item.id === line.choice)
    ? { chargesTogether: charges.reduce((sum, item) => sum + (line.probabilities[item.id] ?? 0), 0) }
    : {};
  return {
    ...together,
    agree: relation.probabilities.agree ?? 0,
    conflict: relation.probabilities.conflict ?? 0,
    conditional: relation.probabilities.conditional ?? 0,
    not_found: relation.probabilities.not_found ?? 0,
    line: line.choice,
    lineProbability: line.probabilities[line.choice] ?? 0,
  };
}
