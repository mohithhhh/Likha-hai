import assert from "node:assert/strict";
import { test } from "node:test";
import { tooMany } from "../lib/limit.ts";
import { linesFrom, paperFrom } from "../lib/shape.ts";
import { areaOf } from "../lib/reply.ts";
import { readyMade, SAMPLES } from "../lib/samples.ts";
import saved from "../lib/saved.json" with { type: "json" };
import savedPitches from "../lib/saved-pitches.json" with { type: "json" };
import { ALL_LANGUAGES, LANGUAGES, WORDS } from "../lib/lang/index.ts";
import { askSeller } from "../lib/message.ts";
import { dropRepeats, keepOwnWords, maybeSeveral, sumUp } from "../lib/pitch.ts";

process.env.SARVAM_API_KEY = "test-only";
const { makeTicket, readTicket } = await import("../lib/ticket.ts");
const { settled, spend, spentToday, today } = await import("../lib/budget.ts");
const { fingerprint, recall, remember } = await import("../lib/remember.ts");
const { patientFetch } = await import("../lib/sarvam.ts");

test("only signed answers can be spoken", () => {
  const ticket = makeTicket("पेज 1 पर लिखा है", "hi");
  assert.deepEqual(readTicket(ticket), { answer: "पेज 1 पर लिखा है", language: "hi", sample: false, kind: null });
  assert.equal(readTicket(makeTicket("Page 1", "en", true))!.sample, true);
  assert.equal(readTicket(makeTicket("Page 1", "en", true, "agree"))!.kind, "agree");
  const other = makeTicket("something else", "en");
  assert.equal(readTicket(`${ticket.split(".")[0]}.${other.split(".")[1]}`), null);
  assert.equal(readTicket(""), null);
});

test("one visitor cannot use up the credits", () => {
  for (let i = 0; i < 30; i++) assert.equal(tooMany("a", "check", 1000 + i), false);
  assert.equal(tooMany("a", "check", 1100), true);
  assert.equal(tooMany("b", "check", 1100), false);
  assert.equal(tooMany("a", "check", 62_000), false);
});

test("spending stops at the daily limits and starts again the next day", async () => {
  process.env.DAILY_RUPEES = "10"; // 1,000 paise: 600 for reading papers, 350 for each visitor.
  const noon = Date.UTC(2030, 0, 1, 6);
  assert.equal(today(Date.UTC(2030, 0, 1, 18, 29)), "2030-01-01");
  assert.equal(today(Date.UTC(2030, 0, 1, 18, 31)), "2030-01-02");
  const pay = async (visitor: string, cost: number, what?: "paper") => {
    const allowed = await spend(visitor, cost, what, noon);
    await settled();
    return allowed;
  };
  assert.equal(await pay("a", 300, "paper"), true);
  assert.equal(await pay("a", 100), false, "one visitor is over their share");
  assert.equal(await pay("b", 300, "paper"), true);
  assert.equal(await pay("c", 50, "paper"), false, "reading papers stops first");
  assert.equal(await pay("c", 300), true, "checks still work");
  assert.equal(await pay("d", 200), false, "the whole day is used up");
  assert.equal(await spentToday(noon), 900);
  assert.equal(await spend("a", 100, "check", noon + 24 * 3600_000), true);
  await settled();
  process.env.DAILY_RUPEES = "0";
  assert.equal(await spend("e", 1, "check", noon + 48 * 3600_000), false, "0 turns live checking off");
  delete process.env.DAILY_RUPEES;
});

test("requests made together are all counted", async () => {
  const day = Date.UTC(2031, 0, 1, 6);
  await Promise.all(Array.from({ length: 20 }, (_, i) => spend(`v${i}`, 10, "check", day)));
  await settled();
  assert.equal(await spentToday(day), 200);
});

test("remembers answers without the words that were said", async () => {
  assert.equal(fingerprint("p", "en", "You only pay once."), fingerprint("p", "en", " you only pay ONCE "));
  assert.notEqual(fingerprint("p", "en", "8% is guaranteed"), fingerprint("p", "en", "4% is guaranteed"));
  assert.notEqual(fingerprint("p", "en", "x"), fingerprint("p", "hi", "x"));
  const reply = { said: "my secret words", audio: "/a", kind: "agree", unsure: false, answer: "Yes", line: null, stamp: null } as const;
  remember("k1", { ...reply });
  remember("k2", { ...reply, unsure: true });
  await new Promise((done) => setTimeout(done, 5));
  assert.deepEqual(await recall("k1"), { kind: "agree", unsure: false, answer: "Yes", line: null, stamp: null });
  assert.equal(await recall("k2"), null);
});

test("a busy answer from Sarvam never asks for a long wait", async () => {
  const real = globalThis.fetch;
  const waits: (string | null)[] = [];
  for (const asked of ["60", "1", null]) {
    globalThis.fetch = async () => new Response("{}", { status: 429, headers: asked ? { "Retry-After": asked } : {} });
    waits.push((await patientFetch("https://example.com")).headers.get("Retry-After"));
  }
  globalThis.fetch = real;
  assert.deepEqual(waits, ["4", "1", "2"]);
});

test("a table row is highlighted as a slice of its table", () => {
  const line = { id: "L1", page: 1, text: "x", box: [0.1, 0.2, 0.9, 0.6], row: { index: 1, count: 4 } };
  assert.deepEqual(areaOf(line)!.map((n) => Number(n.toFixed(3))), [0.1, 0.3, 0.9, 0.4]);
  assert.equal(areaOf({ ...line, box: [] }), null);
});

test("every suggested promise has a saved answer in both languages", () => {
  for (const item of SAMPLES) {
    for (const { id, text } of readyMade(item)) {
      for (const language of ALL_LANGUAGES) {
        const reply = (saved as Record<string, { said: string; audio: string }>)[`${id}-${language}`];
        assert.equal(reply?.said, text[language]);
        assert.equal(reply.audio, `/saved/${id}-${language}.mp3`);
      }
    }
  }
});

test("every ready-made pitch has a saved summary that matches its answers", () => {
  for (const { pitch } of SAMPLES) {
    for (const language of ALL_LANGUAGES) {
      const replies = pitch.parts.map(({ id }) => (saved as unknown as Record<string, { kind: "agree"; answer: string }>)[`${id}-${language}`]);
      assert.equal((savedPitches as Record<string, { answer: string }>)[`${pitch.id}-${language}`].answer, sumUp(replies, language));
    }
  }
});

test("a pitch is only split into the seller's own words", () => {
  const said = "You pay for 5 years, there is no risk, and the bonus is guaranteed.";
  assert.deepEqual(keepOwnWords("- You pay for 5 years\n- and there is no risk.\n- the bonus is guaranteed", said), ["You pay for 5 years", "there is no risk", "the bonus is guaranteed"]);
  assert.deepEqual(keepOwnWords("- You pay for 7 years", said), [], "a changed number is thrown out");
  assert.deepEqual(keepOwnWords("- The company promises a free holiday abroad", said), [], "an invented promise is thrown out");
  assert.deepEqual(keepOwnWords("Here are the promises:\nrisk", said), []);
  assert.deepEqual(dropRepeats(["just one lakh rupees", "In total you pay just one lakh rupees", "no risk", "no risk"]), ["In total you pay just one lakh rupees", "no risk"]);
  assert.equal(maybeSeveral("You only pay once."), false);
  assert.equal(maybeSeveral(said), true);
});

test("the message to the seller asks about everything the paper doesn't confirm", () => {
  const line = { id: "L1", page: 1, text: "Mode of premium payment: Yearly", translated: "वार्षिक", area: null };
  const red = { said: "You only pay once.", kind: "conflict", unsure: false, line } as const;
  const green = { said: "It runs for 20 years.", kind: "agree", unsure: false, line } as const;
  const grey = { said: "You get a gift.", kind: "not_found", unsure: false, line: null } as const;
  assert.equal(askSeller([green], "en"), null);
  const message = askSeller([red, green, grey], "en")!;
  assert.match(message, /1\. You said: "You only pay once\."\nPage 1 says: "Mode of premium payment: Yearly"/);
  assert.match(message, /2\. You said: "You get a gift\."\nI couldn't find this/);
  assert.doesNotMatch(message, /20 years|lie|fraud|cheat|false/i);
  assert.match(askSeller([red], "hi")!, /"Mode of premium payment: Yearly"/, "the policy is quoted in its own words");
});

test("a paper sent by the browser is checked before use", () => {
  const line = { page: 1, text: "Premium: 5,000", box: [0, 0, 1, 1], extra: "dropped" };
  assert.deepEqual(linesFrom([line]), [{ page: 1, text: "Premium: 5,000", box: [0, 0, 1, 1] }]);
  for (const bad of [null, [], [{ ...line, page: 0 }], [{ ...line, text: 5 }], [{ ...line, box: ["a", 0, 1, 1] }], [{ ...line, text: "x".repeat(9000) }]]) {
    assert.equal(linesFrom(bad), null);
  }
  const facts = { numbers: [{ field: "premium", value: 5000, line: "L1" }, { field: "premium", value: 1, line: "L1" }], frequency: null };
  assert.deepEqual(paperFrom(JSON.stringify({ lines: [line], facts }))!.facts.numbers.map((fact) => fact.value), [5000]);
  assert.equal(paperFrom("{broken"), null);
});

test("every language says everything in its own script, with the same numbers", () => {
  const FREE = new Set(["ui.brand"]);
  for (const language of ALL_LANGUAGES) {
    const walk = (words: object, english: object, path: string) => {
      for (const [key, value] of Object.entries(english)) {
        const mine = (words as Record<string, unknown>)[key];
        assert.equal(typeof mine, typeof value, `${language} ${path}${key}`);
        if (typeof value === "object") walk(mine as object, value, `${path}${key}.`);
        else {
          const text = typeof mine === "function" ? String(mine(...(key === "amount" ? ["7", "lakh"] : [7, 9, 9, 9]))) : String(mine);
          if (!FREE.has(path + key)) assert.match(text, LANGUAGES[language].script, `${language} ${path}${key}: ${text}`);
          assert.doesNotMatch(text, /undefined|NaN|[^0-9\P{Nd}]/u, `${language} ${path}${key}: ${text}`);
          if (typeof mine === "function" && !["start", "lakh", "crore"].includes(key)) assert.match(text, /[79]/, `${language} ${path}${key} lost its number: ${text}`);
        }
      }
    };
    walk(WORDS[language], WORDS.en, "");
  }
});
