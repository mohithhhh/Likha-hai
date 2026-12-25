import type { Language } from "@/lib/answer.ts";
import type { Reply } from "@/lib/reply.ts";

type Both = Record<Language, string>;

export const VERDICTS: Record<"agree" | "conflict" | "conditional" | "silent" | "unsure", Both> = {
  agree: { hi: "हाँ, यह लिखा है", en: "Yes, this is written" },
  conflict: { hi: "काग़ज़ कुछ और कहता है", en: "The paper says otherwise" },
  conditional: { hi: "पूरी बात यह नहीं है", en: "There's a catch" },
  silent: { hi: "यह कहीं नहीं लिखा है", en: "Not written here" },
  unsure: { hi: "यह पक्का नहीं हो रहा", en: "Can't confirm this" },
};

export const verdictOf = (reply: Reply) => VERDICTS[reply.kind === "not_found" ? (reply.unsure ? "unsure" : "silent") : reply.kind];

export const PROBLEMS: Record<string, Both> = {
  no_speech: { hi: "आवाज़ नहीं आई। बटन दबाकर रखिए और फिर बोलिए।", en: "We didn't hear anything. Hold the button and say it again." },
  mic_blocked: { hi: "माइक बंद है। ब्राउज़र की सेटिंग में माइक चालू कीजिए, या लिखकर पूछिए।", en: "The microphone is off for this site. Turn it on in your browser settings, or type the promise." },
  no_mic: { hi: "यहाँ माइक नहीं मिला। लिखकर पूछिए।", en: "No microphone found here. Type the promise instead." },
  busy: { hi: "बहुत सारे सवाल आ गए। एक मिनट बाद फिर कोशिश कीजिए।", en: "Too many checks at once. Try again in a minute." },
  too_long: { hi: "रिकॉर्डिंग लंबी है। एक बार में एक ही बात बोलिए।", en: "That recording is too long. Say one promise at a time." },
  offline: { hi: "अभी नई बात जाँच नहीं सकते। नीचे दिए गए वादे चुनकर देखिए।", en: "Live checking is off right now. The ready-made promises below still work." },
  failed: { hi: "जाँच पूरी नहीं हुई। फिर से कोशिश कीजिए।", en: "The check didn't finish. Try again." },
};
