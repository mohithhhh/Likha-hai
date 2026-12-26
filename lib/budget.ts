// Stops the app from spending more Sarvam credits in a day than its owner allows.
// Amounts are in paise and are estimates from Sarvam's pay-as-you-go prices, charged before the work starts.
// The totals live in Vercel's Runtime Cache, which every copy of the server in a region shares.
import { createHmac } from "node:crypto";
import { getCache, waitUntil } from "@vercel/functions";

const PAISE = 100;
const DAY = 36 * 60 * 60;
/** Each server copy adds to one of these slots, so copies rarely overwrite each other's total. */
const SLOTS = 8;
const slot = Math.floor(Math.random() * SLOTS);

const limits = () => {
  const set = Number(process.env.DAILY_RUPEES);
  const day = (Number.isFinite(set) && process.env.DAILY_RUPEES ? Math.max(0, set) : 100) * PAISE;
  // Reading new policies stops first, so checking the samples keeps working.
  return { day, papers: day * 0.6, visitor: day * 0.35 };
};

export const costOf = {
  /** Listening, translating the promise, and Prism reading the paper. A visitor's own paper is sent each time. */
  check: (audioBytes: number, paperCharacters: number) => 3 + Math.min(25, audioBytes / 8000) + paperCharacters * 0.0002,
  /** Bulbul v4 Flash: 2 rupees for 1,000 characters. */
  speak: (characters: number) => characters * 0.2,
  /** Document AI: half a rupee a page. */
  page: () => 50,
  facts: (characters: number) => 3 + characters * 0.0005,
};

/** The day in India, so the limit resets at midnight there. */
export const today = (now = Date.now()) => new Date(now + 5.5 * 3600_000).toISOString().slice(0, 10);

const cache = () => getCache({ namespace: "likha-hai-budget" });
const read = async (key: string) => Number(await cache().get(key)) || 0;
/** Visitors are counted by a scrambled address that can't be turned back into the real one without the key. */
const nameOf = (visitor: string) => createHmac("sha256", `likha-hai-visitor:${process.env.SARVAM_API_KEY}`).update(visitor).digest("base64url").slice(0, 22);

let writing: Promise<unknown> = Promise.resolve();
function add(keys: string[], cost: number) {
  // One at a time, so two requests on the same server copy can't both add to the same old total.
  writing = writing
    .then(() => Promise.all(keys.map(async (key) => cache().set(key, (await read(key)) + cost, { ttl: DAY }))))
    .catch((error: Error) => console.error("budget not saved", error.name));
  waitUntil(writing);
}

export async function spentToday(now = Date.now()): Promise<number> {
  const totals = await Promise.all(Array.from({ length: SLOTS }, (_, index) => read(`${today(now)}:${index}`)));
  return totals.reduce((sum, total) => sum + total, 0);
}

/** Returns true and records the cost if it fits today's limits. */
export async function spend(visitor: string, cost: number, what: "check" | "paper" = "check", now = Date.now()): Promise<boolean> {
  const { day, papers, visitor: each } = limits();
  const mine = `${today(now)}:v:${nameOf(visitor)}`;
  try {
    const [total, own] = await Promise.all([spentToday(now), read(mine)]);
    if (total + cost > (what === "paper" ? papers : day) || own + cost > each) {
      console.warn(`budget: refused a ${what}, ${Math.round(total)} paise used today`);
      return false;
    }
    console.log(`budget: ${Math.round(total + cost)} of ${day} paise used today`);
  } catch (error) {
    // If the counter can't be read, the app keeps working. The other limits still apply.
    console.error("budget not read", (error as Error).name);
  }
  add([`${today(now)}:${slot}`, mine], cost);
  return true;
}

/** For the tests. */
export const settled = () => writing;
