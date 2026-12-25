import assert from "node:assert/strict";
import { test } from "node:test";
import { speak } from "../lib/answer.ts";
import { parseClaim, type Claim } from "../lib/claim.ts";
import { keepProven, parseRows } from "../lib/facts.ts";
import { numbersIn, rupees, shortRupees } from "../lib/numbers.ts";
import { toLines } from "../lib/paper.ts";
import { loadPaper } from "../lib/check.ts";
import { keepsNumbers } from "../lib/translate.ts";
import { decide, type Opinion } from "../lib/verdict.ts";

const yearly = loadPaper("suraksha-bachat");
const single = loadPaper("ek-nivesh");
const claim = (part: Partial<Claim>): Claim => ({
  english: "x", numbers: [], frequency: null, guaranteed: false, approximate: false, hasMore: false, ...part,
});
const opinion = (part: Partial<Opinion>): Opinion => ({
  agree: 0, conflict: 0, conditional: 0, not_found: 0, line: "L25", lineProbability: 0.7, ...part,
});
const ask = (paper: typeof yearly, c: Partial<Claim>, o: Partial<Opinion>) =>
  decide(claim(c), paper.facts, opinion(o), paper.lines);

test("reads Indian number formats", () => {
  assert.deepEqual(numbersIn("Rs. 10,50,000 over 20 years"), [1050000, 20]);
  assert.deepEqual(numbersIn("10.5 lakh or 1.2 crore"), [1050000, 12000000]);
  assert.equal(rupees(1000000), "₹10,00,000");
  assert.equal(shortRupees(1000000), "₹10 lakh");
});

test("splits table rows into separate lines and marks headings", () => {
  const lines = toLines(1, [
    { text: "Plan summary", layout_tag: "section-title", reading_order: 1 },
    { text: "<table><tr><th>Item</th><th>Value</th></tr><tr><td>Policy term</td><td>20 years</td></tr></table>", reading_order: 2 },
  ]);
  assert.deepEqual(lines.map((line) => [line.text, line.heading ?? false]), [
    ["Plan summary", true], ["Item: Value", true], ["Policy term: 20 years", false],
  ]);
});

test("drops facts that the paper does not back up", () => {
  const lines = [{ id: "L1", page: 1, text: "Annualised premium: Rs. 1,00,000", box: [] }];
  const rows = "premium | 100000 | L1\npremium | 200000 | L1\nsum_assured | 100000 | L9\nfrequency | monthly | L1\nnonsense";
  assert.deepEqual(keepProven(parseRows(rows), lines), {
    numbers: [{ field: "premium", value: 100000, line: "L1" }], frequency: null,
  });
});

test("a half-yearly premium is not a yearly premium", () => {
  const lines = [{ id: "L1", page: 1, text: "Mode: Half-yearly", box: [] }];
  assert.equal(keepProven(parseRows("frequency | yearly | L1"), lines).frequency, null);
});

test("reads a claim and ignores malformed rows", () => {
  const read = parseClaim("english | Pay five lakh once.\nnumber | premium | 500000\nnumber | height | 6\nfrequency | single\nguaranteed | no");
  assert.deepEqual(read, claim({ english: "Pay five lakh once.", numbers: [{ field: "premium", value: 500000 }], frequency: "single" }));
  assert.throws(() => parseClaim("sorry"));
});

test("pay once: red with a stamp on the yearly plan, green on the single-premium plan", () => {
  const red = ask(yearly, { frequency: "single" }, { conflict: 0.94 });
  assert.equal(red.kind, "conflict");
  assert.deepEqual(red.stamp, { said: 100000, written: 1000000 });
  assert.match(red.line!.text, /Yearly/);
  assert.equal(ask(single, { frequency: "single" }, { agree: 0.85 }).kind, "agree");
});

test("the code alone can never turn an answer red", () => {
  const misheard = { numbers: [{ field: "free_look_days" as const, value: 0 }], hasMore: true };
  assert.equal(ask(yearly, misheard, { not_found: 0.96 }).kind, "not_found");
  assert.equal(ask(yearly, { frequency: "single" }, { agree: 0.8 }).kind, "not_found");
});

test("a clash between the code and Prism is never green or red", () => {
  assert.equal(ask(yearly, { frequency: "single" }, { agree: 0.95 }).reason, "unsure");
  assert.equal(ask(yearly, { frequency: "yearly" }, { conflict: 0.95 }).reason, "unsure");
});

test("a number printed on the line Prism picked is not compared with another fact", () => {
  const misread = { numbers: [{ field: "sum_assured" as const, value: 940000 }] };
  assert.equal(ask(single, misread, { conflict: 0.34, conditional: 0.62, line: "L18" }).kind, "conditional");
});

test("shows the fact that the promise is mainly about", () => {
  const tenYears = { frequency: "yearly" as const, numbers: [{ field: "payment_years" as const, value: 10 }] };
  assert.equal(ask(yearly, tenYears, { agree: 0.9, line: "L12" }).line!.id, "L12");
});

test("the code cannot turn an answer green when Prism sees a conflict", () => {
  assert.notEqual(ask(yearly, { frequency: "yearly" }, { conflict: 0.8, not_found: 0.2 }).kind, "agree");
});

test("Prism alone needs to be at least 90% sure for red, and needs a line", () => {
  assert.equal(ask(yearly, {}, { conflict: 0.95 }).kind, "conflict");
  assert.equal(ask(yearly, {}, { conflict: 0.8, not_found: 0.2 }).kind, "not_found");
  assert.equal(ask(yearly, {}, { conflict: 0.95, lineProbability: 0.1 }).kind, "not_found");
  assert.equal(ask(yearly, {}, { conflict: 0.56, conditional: 0.41 }).kind, "conditional");
});

test("maturity: guaranteed, illustrated and invented amounts", () => {
  const maturity = (value: number) => [{ field: "maturity" as const, value }];
  assert.equal(ask(yearly, { numbers: maturity(1050000), guaranteed: true }, { agree: 0.9 }).kind, "agree");
  assert.equal(ask(yearly, { numbers: maturity(1960000) }, { conditional: 0.7 }).kind, "conditional");
  assert.equal(ask(yearly, { numbers: maturity(1960000), guaranteed: true }, { conflict: 0.95 }).kind, "conflict");
});

test("every verdict except not_found shows a real line from the paper", () => {
  for (const o of [{ agree: 1 }, { conflict: 1 }, { conditional: 1 }, { not_found: 1 }]) {
    const verdict = ask(yearly, {}, o);
    if (verdict.kind === "not_found") assert.equal(verdict.line, null);
    else assert.ok(yearly.lines.includes(verdict.line!));
  }
});

test("translations must keep the numbers", () => {
  assert.ok(keepsNumbers("After two years, 80% is paid", "2 साल बाद 80% मिलता है"));
  assert.ok(!keepsNumbers("80% is paid", "90% मिलता है"));
  assert.ok(!keepsNumbers("80% is paid", "पैसा मिलता है"));
});

test("speaks the answer in the listener's language", () => {
  const red = ask(yearly, { frequency: "single" }, { conflict: 0.94 });
  assert.equal(speak(red, yearly.facts, "en"), 'Page 1 says you pay every year, for 10 years. Where is "only once" written?');
  assert.equal(speak(red, yearly.facts, "hi"), "पेज 1 पर लिखा है, पैसा हर साल देना है, 10 साल तक। सिर्फ़ एक बार, यह कहाँ लिखा है?");
});
