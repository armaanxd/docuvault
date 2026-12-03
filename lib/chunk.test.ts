import assert from "node:assert/strict";
import test from "node:test";
import { chunkUnits } from "./chunk.ts";

const u = (text: string, page: number | null = null, section: string | null = null) => ({ text, page, section });
test("chunks carry their location and offsets into the joined text", () => {
  const units = [u("alpha", 1), u("bravo", 2)];
  const chunks = chunkUnits(units);
  assert.deepEqual(chunks.map((c) => [c.page, c.index]), [[1, 0], [2, 1]]);
  const text = units.map((x) => x.text).join("\n\n");
  assert.equal(text.slice(chunks[1].start, chunks[1].end), "bravo");
});
test("skips empty units but keeps numbering", () => {
  const chunks = chunkUnits([u("", 1), u("  ", 2), u("charlie", 3)]);
  assert.equal(chunks.length, 1);
  assert.equal(chunks[0].page, 3);
});
test("long unit splits with overlap and never crosses units", () => {
  const chunks = chunkUnits([u("a".repeat(2500), null, "Intro"), u("b", null, "End")], 1200, 200);
  assert.deepEqual(chunks.map((c) => c.section), ["Intro", "Intro", "Intro", "End"]);
  assert.ok(chunks.every((c) => c.content.length <= 1200));
});
test("offsets match content for every chunk, including split units after empty ones", () => {
  const units = [u("", 1), u("x".repeat(30) + " tail", 2), u("next", 3)];
  const chunks = chunkUnits(units, 20, 5);
  const text = units.map((x) => x.text).join("\n\n");
  assert.ok(chunks.length > 2);
  for (const c of chunks) assert.equal(text.slice(c.start, c.end), c.content);
});
test("rejects overlap >= chunk size and non-positive size", () => {
  assert.throws(() => chunkUnits([u("abc")], 10, 10), RangeError);
  assert.throws(() => chunkUnits([u("abc")], 0, 0), RangeError);
});
