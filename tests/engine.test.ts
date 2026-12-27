import assert from "node:assert/strict";
import { test } from "node:test";
import { speak } from "../lib/answer.ts";
import { parseClaim, type Claim } from "../lib/claim.ts";
import { keepProven, parseRows } from "../lib/facts.ts";
import { numbersIn, rupees, shortRupees } from "../lib/numbers.ts";
import { toLines } from "../lib/paper.ts";
import { rowsOf } from "../lib/table.ts";
import { sentences } from "../lib/text.ts";
import { loadPaper } from "../lib/load.ts";
import { keepsNumbers } from "../lib/translate.ts";
import { isCharge } from "../lib/judge.ts";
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

test("\"every year\" about something else never picks the payment line", () => {
  const bonus = ask(yearly, { frequency: "monthly", hasMore: true }, { conflict: 0.95, line: "L23", lineProbability: 0.9 });
  assert.deepEqual([bonus.kind, bonus.line!.id], ["conflict", "L23"]);
  const charge = ask(single, { frequency: "yearly" }, { agree: 0.96, line: "L22", lineProbability: 0.92 });
  assert.deepEqual([charge.kind, charge.line!.id], ["agree", "L22"]);
  // Still a payment promise when Prism is not sure of the line, or when the promise is "only once".
  assert.equal(ask(single, { frequency: "yearly" }, { conflict: 0.95 }).line!.id, "L8");
  assert.equal(ask(yearly, { frequency: "single" }, { conflict: 0.95, lineProbability: 0.95 }).line!.id, "L11");
});

test("one number is not used twice, and spelled-out numbers count as printed", () => {
  const rows = "number | premium | 100000\nnumber | payment_years | 10\nnumber | policy_years | 10\nfrequency | yearly";
  const fields = (english: string) => parseClaim(`english | ${english}\n${rows}`).numbers.map((item) => item.field);
  assert.deepEqual(fields("You pay 1 lakh a year for 10 years."), ["premium", "payment_years"]);
  assert.deepEqual(fields("Pay for 10 years and the policy ends after 10 years."), ["premium", "payment_years", "policy_years"]);
  const once = parseClaim("english | The premium has to be paid 1 time in a year.\nnumber | payment_years | 1\nfrequency | yearly");
  assert.deepEqual(once.numbers, []);
  // L26 says "the first two full years", so the 2 is not about how long the policy lasts.
  const misread = { numbers: [{ field: "policy_years" as const, value: 2 }], hasMore: true };
  assert.equal(ask(yearly, misread, { agree: 0.85, line: "L26" }).kind, "agree");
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

test("table columns keep their headings, and a title is not repeated", () => {
  const [title, , , row] = rowsOf(
    '<table><tr><th colspan="3">Loans</th></tr><tr><th rowspan="2">Option</th><th colspan="2">Term</th></tr><tr><th>10 years</th><th>15 years</th></tr><tr><th>Option 1</th><td>70%</td><td>60%</td></tr></table>',
  );
  assert.deepEqual([title.text, title.heading], ["Loans", true]);
  assert.deepEqual([row.text, row.heading], ["Option: Option 1; Term, 10 years: 70%; Term, 15 years: 60%", false]);
});

test("a taller table row takes a taller slice", () => {
  const rows = rowsOf("<table><tr><td>a</td><td>1<br>2<br>3</td></tr><tr><td>b</td><td>4</td></tr></table>");
  assert.deepEqual(rows.map((row) => row.slice), [[0, 0.75], [0.75, 1]]);
});

test("AI descriptions of pictures are never treated as words on the paper", () => {
  assert.deepEqual(toLines(1, [{ layout_tag: "image", text: "The image shows a guaranteed return" }]), []);
});

test("long paragraphs become sentences without breaking amounts", () => {
  const long = `The premium is Rs. 5,000 a month for this plan. ${"Many other words are here to make it long. ".repeat(7)}`;
  const parts = sentences(long);
  assert.ok(parts.length > 1);
  assert.ok(parts[0].startsWith("The premium is Rs. 5,000 a month"));
  assert.equal(parts.join(" "), long.trim());
});

test("several values or a menu of frequencies are left to Prism", () => {
  const lines = ["Premium: 5,000", "Premium: 9,000", "Pay yearly, half-yearly or monthly", "Death benefit: 7,000"].map((text, i) => ({ id: `L${i + 1}`, page: 1, text, box: [] }));
  const rows = "premium | 5000 | L1\npremium | 9000 | L2\nguaranteed_maturity | 7000 | L4\nfrequency | yearly | L3";
  assert.deepEqual(keepProven(parseRows(rows), lines), { numbers: [], frequency: null });
});

test("says 'not written' only when sure of it", () => {
  assert.equal(ask(yearly, {}, { not_found: 0.95 }).reason, "silent");
  assert.equal(ask(yearly, {}, { not_found: 0.45, conflict: 0.4 }).reason, "unsure");
});

test("a very long line is pointed to, not half read out", () => {
  const line = { id: "L1", page: 4, text: "word ".repeat(100), box: [] };
  assert.equal(speak({ kind: "conditional", reason: "prism", line, comparison: null, stamp: null }, yearly.facts, "en"), "There's a catch. Read the marked line on page 4.");
});

test("one right number does not make the whole promise true", () => {
  const promise = { numbers: [{ field: "policy_years" as const, value: 10 }, { field: "sum_assured" as const, value: 940000 }] };
  assert.equal(ask(single, promise, { conditional: 0.62, conflict: 0.34, line: "L18" }).kind, "conditional");
});

test("items of a numbered list are quoted one at a time", () => {
  const list = `i. Policy Term : 10 years ii. Maximum Age : 50 years iii. Mode of Premium payment : Single premium ${"iv. Another item that says something else here ".repeat(5)}`;
  assert.ok(sentences(list).includes("iii. Mode of Premium payment : Single premium"));
});

test("a guaranteed amount is money at the end, unless the promise is about life cover", () => {
  const field = (english: string) => parseClaim(`english | ${english}\nnumber | sum_assured | 2000000\nfrequency | none`).numbers[0].field;
  assert.equal(field("You will definitely get twenty lakh."), "maturity");
  assert.equal(field("Your family will get twenty lakh."), "sum_assured");
  assert.equal(field("There is a life cover of twenty lakh."), "sum_assured");
});

test("'no charges' shows one of the listed charges, even when they share the blame", () => {
  const split = { conflict: 0.95, line: "L21", lineProbability: 0.25 };
  assert.equal(ask(single, {}, split).kind, "not_found");
  assert.deepEqual([ask(single, {}, { ...split, chargesTogether: 0.95 }).kind, ask(single, {}, { ...split, chargesTogether: 0.95 }).line?.id], ["conflict", "L21"]);
  // Sharing the blame never lowers the bar for red.
  assert.equal(ask(single, {}, { ...split, conflict: 0.85, chargesTogether: 0.95 }).kind, "not_found");
});

test("only a line with a charge and its amount counts as a charge", () => {
  assert.ok(isCharge("Fund management charge: 1.35% a year of the fund value"));
  assert.ok(isCharge("Policy administration charge: Rs. 100 a month"));
  assert.ok(!isCharge("Twelve switches in each policy year are free of charge."));
  assert.ok(!isCharge("Charge: Rate"));
});

test("a promise never ends in a loose 'this'", () => {
  const english = (text: string) => parseClaim(`english | ${text}`).english;
  assert.equal(english("No charge is deducted in this."), "No charge is deducted in this plan.");
  assert.equal(english("There is no risk here."), "There is no risk in this plan.");
  assert.equal(english("There is no charge in this plan."), "There is no charge in this plan.");
});

test("a zero nobody said is ignored", () => {
  const numbers = (english: string) => parseClaim(`english | ${english}\nnumber | lock_in_years | 0`).numbers.length;
  assert.equal(numbers("You can make 4 free withdrawals a year after the lock-in ends."), 0);
  assert.equal(numbers("There is no lock-in."), 1);
});

test("sure it is not the whole truth means a catch, whichever side is ahead", () => {
  const at = (conflict: number, conditional: number) => ask(yearly, {}, { conflict, conditional, line: "L27", lineProbability: 0.9 }).kind;
  assert.equal(at(0.62, 0.33), "conditional");
  assert.equal(at(0.46, 0.5), "conditional");
  assert.equal(at(0.3, 0.5), "not_found");
});
