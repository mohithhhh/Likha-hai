import { SarvamAIClient } from "sarvamai";

let client: SarvamAIClient | undefined;

const LONGEST_WAIT = 4; // seconds

/** When Sarvam is busy the client tries again by itself. This keeps each wait short, as someone is watching the screen. */
export const patientFetch: typeof fetch = async (...request) => {
  const response = await fetch(...request);
  if (response.status !== 429) return response;
  const headers = new Headers(response.headers);
  const asked = Number(headers.get("Retry-After"));
  headers.set("Retry-After", String(Math.min(LONGEST_WAIT, asked > 0 ? Math.ceil(asked) : 2)));
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
};

export function sarvam(): SarvamAIClient {
  if (client) return client;
  const apiSubscriptionKey = process.env.SARVAM_API_KEY;
  if (!apiSubscriptionKey) {
    throw new Error("SARVAM_API_KEY is missing. Copy .env.example to .env and add your key.");
  }
  client = new SarvamAIClient({ apiSubscriptionKey, fetch: patientFetch });
  return client;
}

type Question = {
  system: string;
  user: string;
  maxTokens?: number;
  /** Accept an answer that was cut off. Only for lists where every row is checked on its own. */
  allowCut?: boolean;
};

type ChatReply = { choices: { finish_reason?: string; message: { content?: string | null } }[] };

/**
 * Asks Sarvam 105B for plain text. This uses the conversations version, which never "thinks" first:
 * in our tests it answered in about half a second, while sarvam-105b kept thinking even with
 * reasoning_effort set to null and ran out of tokens.
 */
export async function askText(question: Question): Promise<string> {
  const reply = (await sarvam().chat.completionsV2({
    model: "sarvam-105b-conversations",
    temperature: 0,
    max_tokens: question.maxTokens ?? 800,
    messages: [
      { role: "system", content: question.system },
      { role: "user", content: question.user },
    ],
  })) as ChatReply;
  const choice = reply.choices[0];
  if (!choice?.message.content || (choice.finish_reason === "length" && !question.allowCut)) {
    throw new Error(`Sarvam 105B returned no complete answer (${choice?.finish_reason ?? "empty"}).`);
  }
  return choice.message.content;
}
