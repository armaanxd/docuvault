// Retrieval eval on samples/sample.pdf: hit@1, hit@5, MRR. Writes eval/results.md.
// Usage: set -a; source .env.local; set +a; npm run eval   (embeddings are cached in eval/cache/)
import { createHash } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { chunkUnits } from "../lib/chunk.ts";
import type { ChunkRow } from "../lib/db.ts";
import { extractDocument } from "../lib/extract.ts";
import { embedTexts } from "../lib/gemini.ts";
import { hitAtK, reciprocalRank } from "../lib/metrics.ts";
import { rankChunks } from "../lib/retrieval.ts";

const MODEL = "gemini-embedding-2";
const CHUNK_SIZE = 1200;
const OVERLAP = 200;
const root = new URL("../", import.meta.url);
const cacheFile = new URL("eval/cache/embeddings.json", root);

// One file, hash -> vector, keys sorted so diffs stay small. Not rounded: rankings must match live runs.
const cache: Record<string, number[]> = existsSync(cacheFile) ? JSON.parse(readFileSync(cacheFile, "utf-8")) : {};
let hits = 0;
let misses = 0;
const key = (kind: string, text: string) => createHash("sha256").update(`${MODEL}\n${kind}\n${text}`).digest("hex");

async function retry<T>(fn: () => Promise<T>, tries = 5): Promise<T> {
  for (let i = 1; ; i++) {
    try {
      return await fn();
    } catch (error) {
      if (i >= tries || !/\((429|5\d\d)\)|TimeoutError/.test(String(error))) throw error;
      console.log(`  Gemini busy, retrying in ${20 * i}s...`);
      await new Promise((r) => setTimeout(r, 20_000 * i));
    }
  }
}

async function embedAll(texts: string[], kind: "document" | "query"): Promise<number[][]> {
  const keys = texts.map((t) => key(kind, t));
  const todo = [...new Set(keys.filter((k) => !cache[k]))];
  hits += keys.length - keys.filter((k) => todo.includes(k)).length;
  misses += todo.length;
  const byKey = new Map(keys.map((k, i) => [k, texts[i]]));
  for (let i = 0; i < todo.length; i += 50) {
    const batch = todo.slice(i, i + 50);
    const vectors = await retry(() => embedTexts(batch.map((k) => byKey.get(k)!), kind));
    batch.forEach((k, j) => (cache[k] = vectors[j]));
  }
  if (todo.length) {
    const sorted = Object.fromEntries(Object.keys(cache).sort().map((k) => [k, cache[k]]));
    writeFileSync(cacheFile, JSON.stringify(sorted));
  }
  return keys.map((k) => cache[k]);
}

const questions: Array<{ question: string; pages: number[] }> = JSON.parse(readFileSync(new URL("eval/questions.json", root), "utf-8"));
const { kind, units } = await extractDocument(readFileSync(new URL("samples/sample.pdf", root)), "sample.pdf");
const chunks = chunkUnits(units, CHUNK_SIZE, OVERLAP);
const docVectors = await embedAll(chunks.map((c) => c.content), "document");
const rows: ChunkRow[] = chunks.map((c, i) => ({
  id: String(c.index), document_id: "sample", document_file_name: "sample.pdf", kind, chunk_index: c.index,
  content: c.content, page: c.page, section: c.section, start_offset: c.start, end_offset: c.end,
  embedding: docVectors[i], created_at: "",
}));
const queryVectors = await embedAll(questions.map((q) => q.question), "query");

const results = questions.map((q, i) => {
  const ranked = rankChunks(queryVectors[i], rows, null, rows.length); // no active document: no boost
  const pages = [...new Set(ranked.map((r) => r.page!))];
  return { ...q, pages: q.pages, ranked: pages, h1: hitAtK(pages, q.pages, 1), h5: hitAtK(pages, q.pages, 5), rr: reciprocalRank(pages, q.pages) };
});
const mean = (f: (r: (typeof results)[number]) => number) => results.reduce((s, r) => s + f(r), 0) / results.length;
const worst = results.map((r, i) => ({ r, i })).sort((a, b) => a.r.rr - b.r.rr || a.i - b.i).slice(0, 3).map((x) => x.r);

const md = `# Retrieval eval

- Date: ${new Date().toISOString().slice(0, 10)}
- Document: samples/sample.pdf (CRS R47644). Pages are PDF page indexes, 1-based, as extractDocument reports them (printed page numbers are 3 lower).
- Embedding model: ${MODEL} (768 dimensions; documents "title: none | text:", queries "task: question answering | query:")
- Chunking: ${CHUNK_SIZE} characters, ${OVERLAP} overlap
- Chunks: ${chunks.length}
- Questions: ${questions.length}

| Metric | Value |
| --- | --- |
| hit@1 | ${mean((r) => r.h1).toFixed(3)} |
| hit@5 | ${mean((r) => r.h5).toFixed(3)} |
| MRR | ${mean((r) => r.rr).toFixed(3)} |

Ranked pages are the unique pages of the chunks in cosine-similarity order.

## Three worst misses

${worst.map((r, n) => `${n + 1}. "${r.question}"\n   - Gold pages: ${r.pages.join(", ")}\n   - Top-5 ranked pages: ${r.ranked.slice(0, 5).join(", ")}\n   - Reciprocal rank: ${r.rr.toFixed(3)}`).join("\n")}
`;
writeFileSync(new URL("eval/results.md", root), md);
console.log(md);
console.log(`Embedding cache: hits ${hits}, misses ${misses} (Gemini texts embedded this run: ${misses}).`);
