// Writes the message a customer can send to the seller. Fixed wording: it asks, and never accuses.
import type { Language } from "./answer.ts";
import type { Reply } from "./reply.ts";

const LONGEST_QUOTE = 300;

/** Null when the paper agrees with everything, because then there is nothing to ask. */
export function askSeller(replies: Pick<Reply, "said" | "kind" | "unsure" | "line">[], language: Language): string | null {
  const hi = language === "hi";
  const open = replies.filter((reply) => reply.kind !== "agree");
  if (open.length === 0) return null;
  const points = open.map(({ said, line, unsure }, index) => {
    // The policy's own words, never a translation, so the seller can find the line.
    const paper = !line
      ? unsure
        ? hi ? "यह किस पेज पर लिखा है?" : "Which page is this on?"
        : hi ? "यह मुझे काग़ज़ में नहीं मिला।" : "I couldn't find this in the policy."
      : line.text.length > LONGEST_QUOTE
        ? hi ? `पेज ${line.page} पर इसके बारे में एक शर्त लिखी है।` : `Page ${line.page} has a condition about this.`
        : hi ? `पेज ${line.page} पर लिखा है: "${line.text}"` : `Page ${line.page} says: "${line.text}"`;
    const number = open.length > 1 ? `${index + 1}. ` : "";
    return `${number}${hi ? "आपने कहा था" : "You said"}: "${said}"\n${paper}`;
  });
  return hi
    ? `नमस्ते। पॉलिसी पर साइन करने से पहले मुझे ${open.length > 1 ? "ये बातें समझनी हैं" : "यह बात समझनी है"}:\n\n${points.join("\n\n")}\n\nआपकी बात काग़ज़ में कहाँ लिखी है, कृपया दिखाइए, या लिखकर भेजिए।`
    : `Hello. Before I sign the policy, please help me with ${open.length > 1 ? "these points" : "this"}:\n\n${points.join("\n\n")}\n\nPlease show me where the policy says what you told me, or send it to me in writing.`;
}
