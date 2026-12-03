import assert from "node:assert/strict";
import test from "node:test";
import {
  embedTexts,
  readAnswer,
  readBatchEmbeddings,
  readEmbedding,
  readSseText,
  streamAnswer,
} from "./gemini.ts";

test("reads Gemini responses and rejects malformed data", () => {
  assert.deepEqual(readEmbedding({ embedding: { values: [0.1, 0.2] } }), [0.1, 0.2]);
  assert.equal(
    readAnswer({ candidates: [{ content: { parts: [{ text: "Hello" }, { text: " world" }] } }] }),
    "Hello world"
  );
  assert.throws(() => readEmbedding({}));
  assert.throws(() => readAnswer({}));
});

test("reads batch embeddings in order and checks count", () => {
  const data = { embeddings: [{ values: [1, 2] }, { values: [3, 4] }] };
  assert.deepEqual(readBatchEmbeddings(data, 2), [[1, 2], [3, 4]]);
  assert.throws(() => readBatchEmbeddings(data, 3));
  assert.throws(() => readBatchEmbeddings({ embeddings: [{ values: ["x"] }] }, 1));
});

test("parses SSE text deltas", () => {
  const line = 'data: {"candidates":[{"content":{"parts":[{"text":"Hi"}]}}]}';
  assert.equal(readSseText(line), "Hi");
  assert.equal(readSseText(""), "");
  assert.equal(readSseText(": keep-alive"), "");
});

test("embedTexts skips the network for an empty batch", async () => {
  assert.deepEqual(await embedTexts([], "document"), []);
});

test("streamAnswer joins lines split across chunks and throws on bad status", async () => {
  const realFetch = globalThis.fetch;
  const realKey = process.env.GEMINI_API_KEY;
  process.env.GEMINI_API_KEY = "test";
  const line = (t: string) => `data: {"candidates":[{"content":{"parts":[{"text":"${t}"}]}}]}\n\n`;
  const full = line("Hel") + line("lo");
  const enc = new TextEncoder();
  try {
    globalThis.fetch = async () =>
      new Response(
        new ReadableStream({
          start(c) {
            c.enqueue(enc.encode(full.slice(0, 20)));
            c.enqueue(enc.encode(full.slice(20)));
            c.close();
          },
        })
      );
    let out = "";
    for await (const d of streamAnswer("q")) out += d;
    assert.equal(out, "Hello");

    globalThis.fetch = async () => new Response("no", { status: 500 });
    await assert.rejects(streamAnswer("q").next(), /500/);
  } finally {
    globalThis.fetch = realFetch;
    if (realKey === undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY = realKey;
  }
});

test("streamAnswer cancels the body on early exit and rejects an empty answer", async () => {
  const realFetch = globalThis.fetch;
  const realKey = process.env.GEMINI_API_KEY;
  process.env.GEMINI_API_KEY = "test";
  const enc = new TextEncoder();
  let cancelled = false;
  try {
    globalThis.fetch = async () =>
      new Response(
        new ReadableStream({
          start(c) {
            c.enqueue(enc.encode('data: {"candidates":[{"content":{"parts":[{"text":"A"}]}}]}\n\n'));
          },
          cancel() {
            cancelled = true;
          },
        })
      );
    for await (const d of streamAnswer("q")) {
      assert.equal(d, "A");
      break;
    }
    assert.ok(cancelled);

    globalThis.fetch = async () => new Response('data: {"usageMetadata":{}}\n\n');
    await assert.rejects(streamAnswer("q").next(), /no answer/);
  } finally {
    globalThis.fetch = realFetch;
    if (realKey === undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY = realKey;
  }
});
