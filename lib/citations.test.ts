import assert from "node:assert/strict";
import test from "node:test";
import { collapseRepeats, plainText, splitCitations } from "./citations.ts";

test("splits numeric citations", () => {
  assert.deepEqual(splitCitations("See [1] and [2, 3]."), [
    { text: "See " }, { n: 1 }, { text: " and " }, { n: 2 }, { n: 3 }, { text: "." },
  ]);
  assert.deepEqual(splitCitations("no cites"), [{ text: "no cites" }]);
  assert.deepEqual(splitCitations("bad [9]", new Set([1])), [{ text: "bad " }]);
});

test("plainText strips Markdown emphasis and normalises bullets", () => {
  assert.equal(
    plainText("Intro:\n* **EU:** risk-based [1].\n- __US__: targeted.\n  * nested"),
    "Intro:\n• EU: risk-based [1].\n• US: targeted.\n  • nested",
  );
  assert.equal(plainText("2 * 3 - 1 and a-b stay"), "2 * 3 - 1 and a-b stay");
});

test("collapseRepeats merges back-to-back chips with the same label", () => {
  const label = (n: number) => (n === 3 ? "p. 2" : "p. 13");
  assert.deepEqual(
    collapseRepeats(splitCitations("A [1, 2]. B [1] [2] [3]. C [1]"), label),
    [{ text: "A " }, { n: 1 }, { text: ". B " }, { n: 1 }, { text: " " }, { n: 3 }, { text: ". C " }, { n: 1 }],
  );
});
