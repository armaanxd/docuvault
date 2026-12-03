import assert from "node:assert/strict";
import test from "node:test";
import { hitAtK, reciprocalRank } from "./metrics.ts";

test("hit@k and reciprocal rank", () => {
  assert.equal(hitAtK([3, 5, 9], [5], 1), 0);
  assert.equal(hitAtK([3, 5, 9], [5], 5), 1);
  assert.equal(reciprocalRank([3, 5, 9], [5]), 0.5);
  assert.equal(reciprocalRank([3, 5, 9], [7]), 0);
});
