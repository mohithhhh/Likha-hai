import type { Language } from "@/lib/answer.ts";
import type { Reply } from "@/lib/reply.ts";

export type Both = Record<Language, string>;

export const VERDICTS: Record<"agree" | "conflict" | "conditional" | "silent" | "unsure", Both> = {
  agree: { hi: "हाँ, यह लिखा है", en: "Yes, it's written" },
  conflict: { hi: "काग़ज़ कुछ और कहता है", en: "The paper says otherwise" },
  conditional: { hi: "पूरी बात यह नहीं है", en: "There's a catch" },
  silent: { hi: "यह कहीं नहीं लिखा है", en: "Not written here" },
  unsure: { hi: "यह पक्का नहीं हो रहा", en: "Can't confirm this" },
};

export const verdictOf = (reply: Reply) => VERDICTS[reply.kind === "not_found" ? (reply.unsure ? "unsure" : "silent") : reply.kind];

/** The scorecard's headline: the most serious result first. */
export function scoreOf(replies: Reply[], language: Language): string {
  const all = replies.length;
  const count = (kind: Reply["kind"]) => replies.filter((reply) => reply.kind === kind).length;
  const [wrong, half, missing] = [count("conflict"), count("conditional"), count("not_found")];
  if (language === "hi") {
    if (wrong) return `${all} में से ${wrong} ${wrong === 1 ? "बात" : "बातें"} काग़ज़ से अलग`;
    if (half) return `${all} में से ${half} में एक शर्त है`;
    if (missing) return `${all} में से ${missing} पक्की नहीं`;
    return `सभी ${all} बातें लिखी हैं`;
  }
  if (wrong) return `${wrong} of ${all} ${wrong === 1 ? "doesn't" : "don't"} match the paper`;
  if (half) return `${half} of ${all} ${half === 1 ? "has" : "have"} a catch`;
  if (missing) return `${missing} of ${all} can't be confirmed`;
  return `All ${all} are written`;
}

const some = (count: number, one: string, more: string) => `${count} ${count === 1 ? one : more}`;
const hindiPages = (count: number) => some(count, "पन्ना", "पन्ने");

/** Everything the screen says, in both languages. */
export const UI = {
  hi: {
    brand: "लिखा है?",
    language: "भाषा",
    policy: "पॉलिसी",
    yours: "अपनी पॉलिसी",
    pages: hindiPages,
    headline: "एजेंट बनिए। झूठ बोलकर देखिए।",
    subline: "एक बात कहिए या पूरी बात एक साथ। जवाब काग़ज़ देगा।",
    ownHeadline: "एजेंट ने आपसे क्या कहा था?",
    ownSubline: "एक बात बोलिए या सब एक साथ। जवाब आपका काग़ज़ देगा।",
    pick: "या इनमें से कुछ चुनिए",
    another: "और आज़माइए",
    checking: "काग़ज़ देख रहे हैं…",
    waiting: "अभी भीड़ है, थोड़ा रुकिए…",
    checked: "अब तक जाँचा",
    wholePitch: "पूरी बात एक साथ",
    checkingAll: (count: number) => `${count} बातें जाँच रहे हैं…`,
    backToAll: (count: number) => `सभी ${count} बातें`,
    leftOut: (count: number) => `${count} और बातें छूट गईं। उन्हें अलग से बोलिए।`,
    retryOne: "जाँच नहीं हुई। फिर से कोशिश कीजिए",
    askSeller: "एजेंट से लिखकर पूछिए",
    whatsapp: "WhatsApp पर भेजिए", copy: "कॉपी कीजिए", copied: "कॉपी हो गया",
    said: "कहा", written: "लिखा है",
    theySaid: "उन्होंने कहा",
    page: (page: number) => `पेज ${page}`,
    open: "पूरा काग़ज़ देखिए", close: "बंद कीजिए",
    stop: "रोकिए", again: "फिर सुनिए", listen: "जवाब सुनिए",
    hold: "दबाकर बोलिए", listening: "सुन रहे हैं… छोड़िए तो जाँचें", allow: "माइक चालू कीजिए",
    type: "या यहाँ लिखिए", typeLabel: "वादा लिखिए", check: "जाँचिए",
    different: "दूसरी पॉलिसी जाँचिए",
    note: "यह सिर्फ़ बताता है कि काग़ज़ में क्या लिखा है। यह पैसों की सलाह नहीं है। आपकी आवाज़ सेव नहीं होती। Sarvam AI उसे लिखावट में बदलता है।",
    samples: "ये नमूना पॉलिसी काल्पनिक हैं।",
    noFacts: "इन पन्नों में प्रीमियम या भुगतान के साल नहीं मिले। देख लीजिए कि यह बेनिफ़िट इलस्ट्रेशन ही है।",
    missed: (count: number) => `${hindiPages(count)} छूट गए, इसलिए वहाँ लिखी बात जवाब में नहीं आएगी।`,
    addTitle: "अपनी पॉलिसी जाँचिए",
    addText: "बेनिफ़िट इलस्ट्रेशन जोड़िए, यानी वे पन्ने जिनमें प्रीमियम, साल और रक़म लिखी है। साइन करने से पहले एजेंट से माँगिए। अभी अंग्रेज़ी काग़ज़ सबसे अच्छे पढ़े जाते हैं।",
    reading: (done: number, all: number) => `पढ़ रहे हैं: ${all} में से ${done}`,
    added: (count: number) => `${hindiPages(count)} जुड़ गए`,
    opening: "खोल रहे हैं…", cancel: "रद्द कीजिए",
    read: "मेरी पॉलिसी पढ़िए", retry: "बाक़ी फिर से पढ़िए",
    photo: "फ़ोटो लीजिए", morePhoto: "एक और फ़ोटो",
    files: "PDF या फ़ोटो चुनिए", moreFiles: "और फ़ाइलें जोड़िए",
    remove: (page: number) => `पेज ${page} हटाइए`,
    limit: (most: number, left: number) => `एक बार में ${most} पन्ने पढ़ सकते हैं, इसलिए ${hindiPages(left)} छूट गए। वहाँ लिखी बात जवाब में नहीं आएगी।`,
    password: "इस PDF पर पासवर्ड है। अक्सर यह जन्मतिथि या फ़ोन नंबर होता है। पासवर्ड इसी फ़ोन में रहता है।",
    unlock: "खोलिए",
    privacy: "हो सके तो नाम और पॉलिसी नंबर ढक दीजिए। पन्ने पढ़ने के लिए Sarvam AI को भेजे जाते हैं, जो उन्हें 8 दिन तक रखता है। यह ऐप उन्हें सेव नहीं करता।",
  },
  en: {
    brand: "Likha Hai?",
    language: "Language",
    policy: "Policy",
    yours: "Your policy",
    pages: (count: number) => some(count, "page", "pages"),
    headline: "You be the agent. Get a lie past it.",
    subline: "Say one promise or the whole pitch. The paper answers.",
    ownHeadline: "What did the agent tell you?",
    ownSubline: "Say one promise or everything they said. Your paper answers.",
    pick: "Or tap a promise",
    another: "Try another",
    checking: "Checking the paper…",
    waiting: "It's busy. Trying again…",
    checked: "Checked so far",
    wholePitch: "A whole pitch",
    checkingAll: (count: number) => `Checking ${count} promises…`,
    backToAll: (count: number) => `All ${count} promises`,
    leftOut: (count: number) => `${some(count, "more promise was", "more promises were")} left out. Say ${count === 1 ? "it" : "them"} separately.`,
    retryOne: "Not checked. Tap to try again",
    askSeller: "Ask the seller in writing",
    whatsapp: "Send on WhatsApp", copy: "Copy", copied: "Copied",
    said: "Said", written: "Written",
    theySaid: "They said",
    page: (page: number) => `Page ${page}`,
    open: "See the full paper", close: "Close",
    stop: "Stop", again: "Play again", listen: "Play answer",
    hold: "Hold and speak", listening: "Listening… let go to check", allow: "Allow the microphone",
    type: "Or type it here", typeLabel: "Type the promise", check: "Check",
    different: "Check a different policy",
    note: "This only tells you what the paper says. It isn't financial advice. We don't keep your recording. Sarvam AI turns it into text.",
    samples: "These sample policies are fictional.",
    noFacts: "We couldn't find a premium or a payment period in these pages. Make sure this is the benefit illustration.",
    missed: (count: number) => `${some(count, "page was", "pages were")} left out, so an answer can miss what's written there.`,
    addTitle: "Check your own policy",
    addText: "Add the benefit illustration: the pages that show your premium, years and amounts. Ask the agent for it before you sign. English papers work best for now.",
    reading: (done: number, all: number) => `Reading: ${done} of ${all}`,
    added: (count: number) => `${some(count, "page", "pages")} added`,
    opening: "Opening…", cancel: "Cancel",
    read: "Read my policy", retry: "Try the rest again",
    photo: "Take a photo", morePhoto: "Take another photo",
    files: "Choose a PDF or photos", moreFiles: "Add more files",
    remove: (page: number) => `Remove page ${page}`,
    limit: (most: number, left: number) => `We can read ${most} pages at a time, so ${some(left, "page was", "pages were")} left out. An answer can miss what's written there.`,
    password: "This PDF has a password. Insurers often use your date of birth or phone number. It stays on this device.",
    unlock: "Open",
    privacy: "Cover names and policy numbers first if you can. Your pages go to Sarvam AI to be read, and it keeps them for up to 8 days. This app doesn't save them.",
  },
} satisfies Record<Language, Record<string, string | ((a: number, b: number) => string)>>;

const ABOUT_HINDI: Record<string, string> = {
  "Total premiums over the full term": "पूरे समय का कुल प्रीमियम",
  "Each premium": "हर बार का प्रीमियम",
  "Life cover": "जीवन बीमा की रक़म",
  "Money at maturity": "मैच्योरिटी पर मिलने वाली रक़म",
};
export const aboutIn = (about: string, language: Language) => (language === "hi" ? ABOUT_HINDI[about] ?? about : about);
export const rupeesIn = (amount: string, language: Language) =>
  language === "hi" ? amount.replace("lakh", "लाख").replace("crore", "करोड़") : amount;

export const PROBLEMS: Record<string, Both> = {
  no_speech: { hi: "आवाज़ नहीं आई। बटन दबाकर रखिए और फिर बोलिए।", en: "We didn't hear anything. Hold the button and say it again." },
  mic_blocked: { hi: "माइक बंद है। ब्राउज़र की सेटिंग में माइक चालू कीजिए, या लिखकर पूछिए।", en: "The microphone is off for this site. Turn it on in your browser settings, or type the promise." },
  no_mic: { hi: "यहाँ माइक नहीं मिला। लिखकर पूछिए।", en: "No microphone found here. Type the promise instead." },
  busy: { hi: "बहुत सारे सवाल आ गए। एक मिनट बाद फिर कोशिश कीजिए।", en: "Too many checks at once. Try again in a minute." },
  slow_down: { hi: "आपने बहुत जल्दी-जल्दी पूछा। एक मिनट बाद फिर कोशिश कीजिए।", en: "That was a lot of checks in a row. Try again in a minute." },
  used_up: { hi: "आज की मुफ़्त जाँच पूरी हो गई। नमूना पॉलिसी के तैयार वादे अब भी चलेंगे। कल फिर आइए।", en: "Today's free checks are used up. The ready-made promises on the sample policies still work. Come back tomorrow." },
  too_long: { hi: "रिकॉर्डिंग लंबी है। एक बार में एक ही बात बोलिए।", en: "That recording is too long. Say one promise at a time." },
  offline: { hi: "अभी नई बात जाँच नहीं सकते। नीचे दिए गए वादे चुनकर देखिए।", en: "Live checking is off right now. The ready-made promises below still work." },
  unreadable: { hi: "एक पन्ना पढ़ा नहीं जा सका। फिर से कोशिश कीजिए, या उसकी साफ़ फ़ोटो लीजिए।", en: "One page couldn't be read. Try again, or take a sharper photo of it." },
  no_text: { hi: "इन पन्नों में पढ़ने लायक लिखावट नहीं मिली। रोशनी में साफ़ फ़ोटो लीजिए।", en: "We couldn't find readable text on these pages. Take a sharper photo in good light." },
  cannot_open: { hi: "यह फ़ाइल नहीं खुली। PDF, JPG या PNG चुनिए।", en: "That file didn't open. Choose a PDF, JPG or PNG." },
  wrong_password: { hi: "पासवर्ड सही नहीं है। फिर से डालिए।", en: "That password didn't work. Check it and try again." },
  many_pages: { hi: "अभी के लिए बहुत पन्ने हो गए। दस मिनट बाद फिर कोशिश कीजिए।", en: "That's a lot of pages for now. Try again in ten minutes." },
  failed: { hi: "जाँच पूरी नहीं हुई। फिर से कोशिश कीजिए।", en: "The check didn't finish. Try again." },
};
