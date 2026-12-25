import assert from "node:assert/strict";
import { test } from "node:test";
import { tooMany } from "../lib/limit.ts";
import { linesFrom, paperFrom } from "../lib/shape.ts";
import { areaOf } from "../lib/reply.ts";
import { SAMPLES } from "../lib/samples.ts";
import saved from "../lib/saved.json" with { type: "json" };

process.env.SARVAM_API_KEY = "test-only";
const { makeTicket, readTicket } = await import("../lib/ticket.ts");

test("only signed answers can be spoken", () => {
  const ticket = makeTicket("पेज 1 पर लिखा है", "hi");
  assert.deepEqual(readTicket(ticket), { answer: "पेज 1 पर लिखा है", language: "hi" });
  const other = makeTicket("something else", "en");
  assert.equal(readTicket(`${ticket.split(".")[0]}.${other.split(".")[1]}`), null);
  assert.equal(readTicket(""), null);
});

test("one visitor cannot use up the credits", () => {
  for (let i = 0; i < 12; i++) assert.equal(tooMany("a", "check", 1000 + i), false);
  assert.equal(tooMany("a", "check", 1100), true);
  assert.equal(tooMany("b", "check", 1100), false);
  assert.equal(tooMany("a", "check", 62_000), false);
});

test("a table row is highlighted as a slice of its table", () => {
  const line = { id: "L1", page: 1, text: "x", box: [0.1, 0.2, 0.9, 0.6], row: { index: 1, count: 4 } };
  assert.deepEqual(areaOf(line)!.map((n) => Number(n.toFixed(3))), [0.1, 0.3, 0.9, 0.4]);
  assert.equal(areaOf({ ...line, box: [] }), null);
});

test("every suggested promise has a saved answer in both languages", () => {
  for (const { suggestions } of SAMPLES) {
    for (const { id, text } of suggestions) {
      for (const language of ["hi", "en"]) {
        const reply = (saved as Record<string, { said: string; audio: string }>)[`${id}-${language}`];
        assert.equal(reply?.said, text[language as "hi" | "en"]);
        assert.equal(reply.audio, `/saved/${id}-${language}.mp3`);
      }
    }
  }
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
