// The sample papers shown in the app, with promises to try.
export type PaperId = "suraksha-bachat" | "ek-nivesh";

type Both = { hi: string; en: string };
/** The same promise in both languages. The saved answers are checked against each one. */
export type Suggestion = { id: string; text: Both };

/** A whole pitch, made of promises that are saved one by one. */
export type SamplePitch = { id: string; text: Both; parts: Suggestion[] };

export const SAMPLES: { id: PaperId; name: Both; kind: Both; pages: number; suggestions: Suggestion[]; pitch: SamplePitch }[] = [
  {
    id: "suraksha-bachat",
    name: { hi: "सुरक्षा बचत", en: "Suraksha Bachat" },
    kind: { hi: "बचत प्लान", en: "Savings plan" },
    pages: 3,
    suggestions: [
      { id: "sb-once", text: { hi: "बस एक बार पैसा देना है।", en: "You only pay once." } },
      { id: "sb-fd", text: { hi: "यह बिल्कुल FD जैसा है।", en: "It's just like a fixed deposit." } },
      { id: "sb-anytime", text: { hi: "पैसा कभी भी निकाल सकते हैं।", en: "You can withdraw your money anytime." } },
      { id: "sb-years", text: { hi: "दस साल तक पैसा देना है।", en: "You pay for ten years." } },
    ],
    pitch: {
      id: "sb-pitch",
      text: {
        hi: "बस एक बार पैसा देना है, बीस लाख पक्का मिलेंगे, कभी भी निकाल लीजिए, और policy बीस साल की है।",
        en: "You only pay once, twenty lakh is guaranteed, you can withdraw anytime, and the policy runs for twenty years.",
      },
      parts: [
        { id: "sb-once", text: { hi: "बस एक बार पैसा देना है।", en: "You only pay once." } },
        { id: "sb-twenty", text: { hi: "Maturity पर बीस लाख पक्का मिलेंगे।", en: "Twenty lakh is guaranteed at maturity." } },
        { id: "sb-anytime", text: { hi: "पैसा कभी भी निकाल सकते हैं।", en: "You can withdraw your money anytime." } },
        { id: "sb-term", text: { hi: "Policy बीस साल की है।", en: "The policy runs for twenty years." } },
      ],
    },
  },
  {
    id: "ek-nivesh",
    name: { hi: "एक निवेश", en: "Ek Nivesh" },
    kind: { hi: "बाज़ार से जुड़ा", en: "Market-linked" },
    pages: 3,
    suggestions: [
      { id: "en-once", text: { hi: "बस एक बार पैसा देना है।", en: "You only pay once." } },
      { id: "en-risk", text: { hi: "इसमें कोई risk नहीं है।", en: "There is no risk in this." } },
      { id: "en-year", text: { hi: "एक साल बाद पैसा निकाल सकते हैं।", en: "You can take the money out after one year." } },
      { id: "en-gift", text: { hi: "फ्री हेल्थ चेक-अप मिलेगा।", en: "You get a free health check-up." } },
    ],
    pitch: {
      id: "en-pitch",
      text: {
        hi: "बस एक बार पैसा देना है, कोई risk नहीं है, एक साल बाद पैसा निकाल सकते हैं, और फ्री हेल्थ चेक-अप मिलेगा।",
        en: "You only pay once, there is no risk, you can take the money out after one year, and you get a free health check-up.",
      },
      parts: [
        { id: "en-once", text: { hi: "बस एक बार पैसा देना है।", en: "You only pay once." } },
        { id: "en-risk", text: { hi: "इसमें कोई risk नहीं है।", en: "There is no risk in this." } },
        { id: "en-year", text: { hi: "एक साल बाद पैसा निकाल सकते हैं।", en: "You can take the money out after one year." } },
        { id: "en-gift", text: { hi: "फ्री हेल्थ चेक-अप मिलेगा।", en: "You get a free health check-up." } },
      ],
    },
  },
];

/** Every ready-made promise, each once. */
export const readyMade = (sample: (typeof SAMPLES)[number]): Suggestion[] =>
  [...sample.suggestions, ...sample.pitch.parts.filter((part) => !sample.suggestions.some((item) => item.id === part.id))];

export const isPaperId = (value: unknown): value is PaperId => SAMPLES.some((sample) => sample.id === value);
