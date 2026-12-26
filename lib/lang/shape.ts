// Everything the app shows, says or writes in one language. Each language is one file in this folder.
import type { Frequency } from "../facts.ts";
import type { Kind } from "../verdict.ts";

type Text = (page: number, text: string) => string;
type Count = (count: number) => string;

export type Words = {
  verdicts: Record<"agree" | "conflict" | "conditional" | "silent" | "unsure", string>;
  /** Spoken answers. Fixed sentences, so nothing is made up at this step. */
  speech: {
    amount: (value: string, unit: "crore" | "lakh" | "none") => string;
    years: Count;
    days: Count;
    frequency: Record<Frequency, string>;
    silent: string; unsure: string; agree: string; catch: string; otherwise: string;
    says: Text;
    marked: Count;
    pays: (page: number, written: string, years: number | undefined, said: string) => string;
    notThis: (page: number, written: string, said: string) => string;
    summary: (all: number, counts: string) => string;
    counts: Record<Kind, Count>;
    rest: string;
  };
  /** The message to the seller. It asks, and never accuses. */
  message: {
    start: Count; said: string; which: string; missing: string; condition: Count; written: Text; end: string;
  };
  /** The scorecard's headline. */
  score: Record<Kind, (count: number, all: number) => string>;
  units: Record<"lakh" | "crore", (value: string) => string>;
  about: Record<"total" | "premium" | "cover" | "maturity", string>;
  ui: Record<
    | "brand" | "language" | "policy" | "yours" | "headline" | "subline" | "ownHeadline" | "ownSubline"
    | "pick" | "another" | "checking" | "waiting" | "checked" | "wholePitch" | "retryOne" | "askSeller"
    | "whatsapp" | "copy" | "copied" | "said" | "written" | "theySaid" | "open" | "close"
    | "stop" | "again" | "listen" | "hold" | "listening" | "allow" | "type" | "typeLabel"
    | "check" | "different" | "note" | "samples" | "noFacts" | "addTitle" | "addText" | "opening"
    | "cancel" | "read" | "retry" | "photo" | "morePhoto" | "files" | "moreFiles" | "password"
    | "unlock" | "privacy",
    string
  > & {
    pages: (count: number) => string;
    checkingAll: (count: number) => string;
    backToAll: (count: number) => string;
    leftOut: (count: number) => string;
    page: (page: number) => string;
    missed: (count: number) => string;
    reading: (done: number, all: number) => string;
    added: (count: number) => string;
    remove: (page: number) => string;
    limit: (most: number, left: number) => string;
  };
  problems: Record<
    | "no_speech" | "mic_blocked" | "no_mic" | "busy" | "slow_down" | "used_up" | "too_long"
    | "offline" | "unreadable" | "no_text" | "cannot_open" | "wrong_password" | "many_pages" | "failed",
    string
  >;
};
