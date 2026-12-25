// The sample papers shown in the app, with promises to try.
export type PaperId = "suraksha-bachat" | "ek-nivesh";

export type Suggestion = { id: string; text: string };

export const SAMPLES: { id: PaperId; name: string; kind: string; pages: number; suggestions: Suggestion[] }[] = [
  {
    id: "suraksha-bachat",
    name: "Suraksha Bachat",
    kind: "Savings plan",
    pages: 3,
    suggestions: [
      { id: "sb-once", text: "बस एक बार पैसा देना है।" },
      { id: "sb-fd", text: "It's just like a fixed deposit." },
      { id: "sb-anytime", text: "पैसा कभी भी निकाल सकते हैं।" },
      { id: "sb-years", text: "You pay for ten years." },
    ],
  },
  {
    id: "ek-nivesh",
    name: "Ek Nivesh",
    kind: "Market-linked",
    pages: 3,
    suggestions: [
      { id: "en-once", text: "बस एक बार पैसा देना है।" },
      { id: "en-risk", text: "इसमें कोई risk नहीं है।" },
      { id: "en-year", text: "You can take the money out after one year." },
      { id: "en-gift", text: "You get a free health check-up." },
    ],
  },
];

export const isPaperId = (value: unknown): value is PaperId => SAMPLES.some((sample) => sample.id === value);
