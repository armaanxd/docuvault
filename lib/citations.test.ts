import assert from "node:assert/strict";
import test from "node:test";
import { splitCitations } from "./citations.ts";

test("splits numeric citations", () => {
  assert.deepEqual(splitCitations("See [1] and [2, 3]."), [
    { text: "See " }, { n: 1 }, { text: " and " }, { n: 2 }, { n: 3 }, { text: "." },
  ]);
  assert.deepEqual(splitCitations("no cites"), [{ text: "no cites" }]);
  assert.deepEqual(splitCitations("bad [9]", new Set([1])), [{ text: "bad " }]);
});
