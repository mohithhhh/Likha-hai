// The sample papers shown in the app, with promises to try.
import type { Language } from "./lang/index.ts";

export type PaperId = "suraksha-bachat" | "ek-nivesh";
type Texts = Record<Language, string>;
/** The same promise in every language. The saved answers are checked against each one. */
export type Suggestion = { id: string; text: Texts };
/** A whole pitch, made of promises that are saved one by one. */
export type SamplePitch = { id: string; text: Texts; parts: Suggestion[] };

const once: Texts = {
  hi: "बस एक बार पैसा देना है।", en: "You only pay once.",
  bn: "শুধু একবার টাকা দিতে হবে।", mr: "फक्त एकदाच पैसे भरायचे आहेत.", te: "ఒక్కసారి డబ్బు కడితే చాలు.",
  ta: "ஒரே ஒரு முறை பணம் கட்டினால் போதும்.", kn: "ಒಂದೇ ಒಂದು ಸಲ ಹಣ ಕಟ್ಟಿದರೆ ಸಾಕು.",
};
const deposit: Texts = {
  hi: "यह बिल्कुल FD जैसा है।", en: "It's just like a fixed deposit.",
  bn: "এটা একদম FD-র মতো।", mr: "हे अगदी FD सारखंच आहे.", te: "ఇది అచ్చం FD లాంటిదే.",
  ta: "இது அப்படியே FD மாதிரிதான்.", kn: "ಇದು ಥೇಟ್ FD ತರಹವೇ.",
};
const anytime: Texts = {
  hi: "पैसा कभी भी निकाल सकते हैं।", en: "You can withdraw your money anytime.",
  bn: "যখন খুশি টাকা তুলতে পারবেন।", mr: "पैसे कधीही काढता येतात.", te: "డబ్బు ఎప్పుడైనా తీసుకోవచ్చు.",
  ta: "பணத்தை எப்போது வேண்டுமானாலும் எடுக்கலாம்.", kn: "ಹಣವನ್ನು ಯಾವಾಗ ಬೇಕಾದರೂ ತೆಗೆಯಬಹುದು.",
};

const sb = {
  once: { id: "sb-once", text: once },
  deposit: { id: "sb-fd", text: deposit },
  anytime: { id: "sb-anytime", text: anytime },
  years: { id: "sb-years", text: {
    hi: "दस साल तक पैसा देना है।", en: "You pay for ten years.",
    bn: "দশ বছর ধরে টাকা দিতে হবে।", mr: "दहा वर्षं पैसे भरायचे आहेत.", te: "పదేళ్లు డబ్బు కట్టాలి.",
    ta: "பத்து வருடம் பணம் கட்ட வேண்டும்.", kn: "ಹತ್ತು ವರ್ಷ ಹಣ ಕಟ್ಟಬೇಕು.",
  } },
  twenty: { id: "sb-twenty", text: {
    hi: "Maturity पर बीस लाख पक्का मिलेंगे।", en: "Twenty lakh is guaranteed at maturity.",
    bn: "Maturity-তে কুড়ি লাখ টাকা পাবেনই।", mr: "Maturity ला वीस लाख नक्की मिळतील.", te: "Maturity కి ఇరవై లక్షలు గ్యారంటీగా వస్తాయి.",
    ta: "Maturity-க்கு இருபது லட்சம் நிச்சயம் கிடைக்கும்.", kn: "Maturity ಗೆ ಇಪ್ಪತ್ತು ಲಕ್ಷ ಖಂಡಿತ ಸಿಗುತ್ತದೆ.",
  } },
  term: { id: "sb-term", text: {
    hi: "Policy बीस साल की है।", en: "The policy runs for twenty years.",
    bn: "Policy-টা কুড়ি বছরের।", mr: "Policy वीस वर्षांची आहे.", te: "Policy ఇరవై ఏళ్లది.",
    ta: "Policy இருபது வருடத்துக்கு.", kn: "Policy ಇಪ್ಪತ್ತು ವರ್ಷದ್ದು.",
  } },
} satisfies Record<string, Suggestion>;

const ek = {
  once: { id: "en-once", text: once },
  risk: { id: "en-risk", text: {
    hi: "इसमें कोई risk नहीं है।", en: "There is no risk in this.",
    bn: "এতে কোনো risk নেই।", mr: "यात काहीही risk नाही.", te: "ఇందులో ఎలాంటి risk లేదు.",
    ta: "இதில் எந்த risk-உம் இல்லை.", kn: "ಇದರಲ್ಲಿ ಯಾವ risk ಕೂಡ ಇಲ್ಲ.",
  } },
  year: { id: "en-year", text: {
    hi: "एक साल बाद पैसा निकाल सकते हैं।", en: "You can take the money out after one year.",
    bn: "এক বছর পরে টাকা তুলতে পারবেন।", mr: "एका वर्षानंतर पैसे काढता येतात.", te: "ఒక సంవత్సరం తర్వాత డబ్బు తీసుకోవచ్చు.",
    ta: "ஒரு வருடத்துக்குப் பிறகு பணத்தை எடுக்கலாம்.", kn: "ಒಂದು ವರ್ಷದ ನಂತರ ಹಣ ತೆಗೆಯಬಹುದು.",
  } },
  gift: { id: "en-gift", text: {
    hi: "फ्री हेल्थ चेक-अप मिलेगा।", en: "You get a free health check-up.",
    bn: "ফ্রি হেলথ চেক-আপ পাবেন।", mr: "फ्री हेल्थ चेक-अप मिळेल.", te: "ఫ్రీ హెల్త్ చెకప్ వస్తుంది.",
    ta: "ஃப்ரீ ஹெல்த் செக்-அப் கிடைக்கும்.", kn: "ಫ್ರೀ ಹೆಲ್ತ್ ಚೆಕಪ್ ಸಿಗುತ್ತದೆ.",
  } },
} satisfies Record<string, Suggestion>;

export const SAMPLES: { id: PaperId; name: Texts; pages: number; suggestions: Suggestion[]; pitch: SamplePitch }[] = [
  {
    id: "suraksha-bachat",
    name: { hi: "सुरक्षा बचत", en: "Suraksha Bachat", bn: "সুরক্ষা বচত", mr: "सुरक्षा बचत", te: "సురక్షా బచత్", ta: "சுரக்ஷா பசத்", kn: "ಸುರಕ್ಷಾ ಬಚತ್" },
    pages: 3,
    suggestions: [sb.once, sb.deposit, sb.anytime, sb.years],
    pitch: {
      id: "sb-pitch",
      text: {
        hi: "बस एक बार पैसा देना है, बीस लाख पक्का मिलेंगे, कभी भी निकाल लीजिए, और policy बीस साल की है।",
        en: "You only pay once, twenty lakh is guaranteed, you can withdraw anytime, and the policy runs for twenty years.",
        bn: "শুধু একবার টাকা দিতে হবে, কুড়ি লাখ টাকা পাবেনই, যখন খুশি তুলতে পারবেন, আর policy-টা কুড়ি বছরের।",
        mr: "फक्त एकदाच पैसे भरायचे आहेत, वीस लाख नक्की मिळतील, कधीही काढता येतात, आणि policy वीस वर्षांची आहे.",
        te: "ఒక్కసారి డబ్బు కడితే చాలు, ఇరవై లక్షలు గ్యారంటీగా వస్తాయి, ఎప్పుడైనా తీసుకోవచ్చు, policy ఇరవై ఏళ్లది.",
        ta: "ஒரே ஒரு முறை பணம் கட்டினால் போதும், இருபது லட்சம் நிச்சயம் கிடைக்கும், எப்போது வேண்டுமானாலும் எடுக்கலாம், policy இருபது வருடத்துக்கு.",
        kn: "ಒಂದೇ ಒಂದು ಸಲ ಹಣ ಕಟ್ಟಿದರೆ ಸಾಕು, ಇಪ್ಪತ್ತು ಲಕ್ಷ ಖಂಡಿತ ಸಿಗುತ್ತದೆ, ಯಾವಾಗ ಬೇಕಾದರೂ ತೆಗೆಯಬಹುದು, policy ಇಪ್ಪತ್ತು ವರ್ಷದ್ದು.",
      },
      parts: [sb.once, sb.twenty, sb.anytime, sb.term],
    },
  },
  {
    id: "ek-nivesh",
    name: { hi: "एक निवेश", en: "Ek Nivesh", bn: "এক নিবেশ", mr: "एक निवेश", te: "ఏక్ నివేశ్", ta: "ஏக் நிவேஷ்", kn: "ಏಕ್ ನಿವೇಶ್" },
    pages: 3,
    suggestions: [ek.once, ek.risk, ek.year, ek.gift],
    pitch: {
      id: "en-pitch",
      text: {
        hi: "बस एक बार पैसा देना है, कोई risk नहीं है, एक साल बाद पैसा निकाल सकते हैं, और फ्री हेल्थ चेक-अप मिलेगा।",
        en: "You only pay once, there is no risk, you can take the money out after one year, and you get a free health check-up.",
        bn: "শুধু একবার টাকা দিতে হবে, কোনো risk নেই, এক বছর পরে টাকা তুলতে পারবেন, আর ফ্রি হেলথ চেক-আপ পাবেন।",
        mr: "फक्त एकदाच पैसे भरायचे आहेत, काहीही risk नाही, एका वर्षानंतर पैसे काढता येतात, आणि फ्री हेल्थ चेक-अप मिळेल.",
        te: "ఒక్కసారి డబ్బు కడితే చాలు, ఎలాంటి risk లేదు, ఒక సంవత్సరం తర్వాత డబ్బు తీసుకోవచ్చు, ఫ్రీ హెల్త్ చెకప్ కూడా వస్తుంది.",
        ta: "ஒரே ஒரு முறை பணம் கட்டினால் போதும், எந்த risk-உம் இல்லை, ஒரு வருடத்துக்குப் பிறகு பணத்தை எடுக்கலாம், ஃப்ரீ ஹெல்த் செக்-அப்பும் கிடைக்கும்.",
        kn: "ಒಂದೇ ಒಂದು ಸಲ ಹಣ ಕಟ್ಟಿದರೆ ಸಾಕು, ಯಾವ risk ಕೂಡ ಇಲ್ಲ, ಒಂದು ವರ್ಷದ ನಂತರ ಹಣ ತೆಗೆಯಬಹುದು, ಫ್ರೀ ಹೆಲ್ತ್ ಚೆಕಪ್ ಕೂಡ ಸಿಗುತ್ತದೆ.",
      },
      parts: [ek.once, ek.risk, ek.year, ek.gift],
    },
  },
];

/** For a visitor's own policy. These are checked live, because we don't know what the paper says. */
export const ANY_PAPER: Suggestion[] = [
  { id: "own-once", text: once },
  { id: "own-fd", text: deposit },
  { id: "own-anytime", text: anytime },
  { id: "own-guaranteed", text: {
    hi: "पूरी रक़म की गारंटी है।", en: "The full amount is guaranteed.",
    bn: "পুরো টাকাটাই গ্যারান্টি।", mr: "पूर्ण रकमेची गॅरंटी आहे.", te: "మొత్తం డబ్బుకి గ్యారంటీ ఉంది.",
    ta: "முழுத் தொகைக்கும் கேரண்டி உண்டு.", kn: "ಪೂರ್ತಿ ಹಣಕ್ಕೆ ಗ್ಯಾರಂಟಿ ಇದೆ.",
  } },
];

/** Every ready-made promise, each once. */
export const readyMade = (sample: (typeof SAMPLES)[number]): Suggestion[] => [...new Set([...sample.suggestions, ...sample.pitch.parts])];

export const isPaperId = (value: unknown): value is PaperId => SAMPLES.some((sample) => sample.id === value);
