import assert from "node:assert/strict";
import test from "node:test";
import { readAnswer, readEmbedding } from "./gemini.ts";

test("reads Gemini responses and rejects malformed data", () => {
  assert.deepEqual(readEmbedding({ embedding: { values: [0.1, 0.2] } }), [0.1, 0.2]);
  assert.equal(
    readAnswer({ candidates: [{ content: { parts: [{ text: "Hello" }, { text: " world" }] } }] }),
    "Hello world"
  );
  assert.throws(() => readEmbedding({}));
  assert.throws(() => readAnswer({}));
});
