import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { detectKind, extractDocument } from "./extract.ts";

const load = (n: string) => readFileSync(new URL(`./fixtures/${n}`, import.meta.url));

test("pdf yields one unit per page", async () => {
  const { units } = await extractDocument(load("three-pages.pdf"), "three-pages.pdf");
  assert.deepEqual(units.map((x) => x.page), [1, 2, 3]);
  assert.equal(units[1].text.trim(), "");
  assert.ok(units[2].text.includes("Charlie"));
});
test("docx headings become sections", async () => {
  const { units } = await extractDocument(load("headings.docx"), "headings.docx");
  assert.deepEqual(units.map((x) => x.section), ["Methods", "Results"]);
  assert.ok(units[1].text.includes("Accuracy was high."));
});
test("docx without headings uses paragraph numbers", async () => {
  const { units } = await extractDocument(load("no-headings.docx"), "no-headings.docx");
  assert.deepEqual(units.map((x) => x.section), ["¶ 1", "¶ 2"]);
});
test("md splits at headings", async () => {
  const { units } = await extractDocument(load("notes.md"), "notes.md");
  assert.deepEqual(units.map((x) => x.section), [null, "Setup", "Usage"]);
});
test("txt uses paragraphs and empty files throw", async () => {
  const { units } = await extractDocument(Buffer.from("a\n\nb"), "a.txt");
  assert.deepEqual(units.map((x) => x.section), ["¶ 1", "¶ 2"]);
  await assert.rejects(extractDocument(Buffer.from("  \n"), "a.txt"), /No readable text/);
});
test("rejects mismatched content", () => {
  assert.throws(() => detectKind(load("three-pages.pdf"), "x.docx"));
  assert.throws(() => detectKind(Buffer.from([0x4d, 0x5a, 0, 0]), "notes.md"));
  assert.throws(() => detectKind(Buffer.from("hi"), "a.exe"));
});
test("pdf words split across text items are rejoined", async () => {
  const sample = readFileSync(new URL("../samples/sample.pdf", import.meta.url));
  const { text, units } = await extractDocument(sample, "sample.pdf");
  for (const word of ["Congressional Research Service", "research and advancement", "the time. Much"]) assert.ok(text.includes(word), word);
  for (const split of ["C ongressional", "resear ch", "the t ime"]) assert.ok(!text.includes(split), split);
  assert.equal(text, units.map((u) => u.text).join("\n\n"));
});
