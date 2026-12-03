import assert from "node:assert/strict";
import test from "node:test";
import { buildPrompt, rankChunks, sourceLabel, stripCitations, type Source } from "./retrieval.ts";

const row = (id: string, documentId: string, embedding: number[]) => ({
  id,
  document_id: documentId,
  document_file_name: `${documentId}.pdf`,
  kind: "pdf" as const,
  chunk_index: 0,
  content: `content ${id}`,
  page: 1,
  section: null,
  start_offset: 0,
  end_offset: 10,
  embedding,
  created_at: "",
});
const src = (o: Partial<Source> = {}): Source => ({
  n: 1,
  documentId: "d",
  documentFileName: "doc.pdf",
  kind: "pdf",
  page: null,
  section: null,
  start: 0,
  end: 1,
  preview: "x",
  score: 1,
  isActiveDocument: false,
  ...o,
});

test("active document boost reorders ties and numbers sources from 1", () => {
  const ranked = rankChunks([1, 0], [row("a", "docA", [1, 0]), row("b", "docB", [1, 0])], "docB");
  assert.equal(ranked[0].documentId, "docB");
  assert.deepEqual(ranked.map((s) => s.n), [1, 2]);
});
test("labels by page or section, with file prefix when multi-file", () => {
  assert.equal(sourceLabel(src({ page: 4 }), false), "p. 4");
  assert.equal(sourceLabel(src({ section: "Projects", documentFileName: "resume.docx" }), true), "resume § Projects");
  assert.equal(sourceLabel(src({ section: "¶ 3" }), false), "¶ 3");
});
test("prompt asks for numeric citations", () => {
  const p = buildPrompt("Q?", [src({ n: 1, page: 4 })], "");
  assert.match(p, /\[1\] \(.*p\. 4\)/);
  assert.match(p, /cite.*\[n\]/i);
  assert.match(p, /plain prose with no Markdown/);
  assert.match(p, /lines starting with "• "/);
});
test("stripCitations removes single and grouped markers", () => {
  assert.equal(stripCitations("Yes [1] and also [2, 3]. Array a[i] stays."), "Yes and also. Array a[i] stays.");
});
