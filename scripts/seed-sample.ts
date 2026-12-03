// Seeds the shared sample document and its precomputed example answers. Re-runnable.
// Usage: npm run seed (needs NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SECRET_KEY, GEMINI_API_KEY).
import { readFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";
import { chunkUnits } from "../lib/chunk.ts";
import { extractDocument } from "../lib/extract.ts";
import { embedText, embedTexts, generateAnswer } from "../lib/gemini.ts";
import { buildPrompt, rankChunks } from "../lib/retrieval.ts";
import type { ChunkRow } from "../lib/db.ts";

const missing = ["NEXT_PUBLIC_SUPABASE_URL", "SUPABASE_SECRET_KEY", "GEMINI_API_KEY"].filter((k) => !process.env[k]);
if (missing.length) {
  console.error(`Missing env: ${missing.join(", ")}`);
  process.exit(1);
}

// Stable id keeps the sample's URLs the same across re-runs.
const DOCUMENT_ID = "sample-ai-overview";
const FILE_NAME = "CRS AI Overview.pdf";
const root = new URL("../samples/", import.meta.url);

const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SECRET_KEY!, {
  auth: { persistSession: false },
});

function must<T>({ data, error }: { data: T; error: { message: string } | null }): NonNullable<T> {
  if (error) throw new Error(error.message);
  return data as NonNullable<T>;
}

// Gemini free tier returns transient 5xx, per-minute 429s and timeouts under load.
async function retry<T>(fn: () => Promise<T>, tries = 3): Promise<T> {
  for (let i = 1; ; i++) {
    try {
      return await fn();
    } catch (error) {
      if (i >= tries || !/\((429|5\d\d)\)|TimeoutError/.test(String(error))) throw error;
      console.log(`  Gemini busy, retrying in ${30 * i}s...`);
      await new Promise((r) => setTimeout(r, 30_000 * i));
    }
  }
}

const bytes = readFileSync(new URL("sample.pdf", root));
const questions: Array<{ question: string }> = JSON.parse(readFileSync(new URL("questions.json", root), "utf-8"));
if (questions.length !== 3) throw new Error("samples/questions.json must hold exactly 3 questions.");

const { kind, units, text } = await extractDocument(bytes, FILE_NAME);
const chunks = chunkUnits(units);
console.log(`Extracted ${units.length} units, ${chunks.length} chunks.`);

const embeddings: number[][] = [];
for (let i = 0; i < chunks.length; i += 100) {
  const batch = chunks.slice(i, i + 100).map((c) => c.content);
  embeddings.push(...(await retry(() => embedTexts(batch, "document"))));
}

const createdAt = new Date().toISOString();
const rows: ChunkRow[] = chunks.map((c, i) => ({
  id: `${DOCUMENT_ID}-${c.index}`,
  document_id: DOCUMENT_ID,
  document_file_name: FILE_NAME,
  kind,
  chunk_index: c.index,
  content: c.content,
  page: c.page,
  section: c.section,
  start_offset: c.start,
  end_offset: c.end,
  embedding: embeddings[i],
  created_at: createdAt,
}));
// All Gemini work happens before anything is deleted, so a failed run keeps the old sample.
const answered = [];
for (const [i, { question }] of questions.entries()) {
  const ranked = rankChunks(await retry(() => embedText(question, "query")), rows, DOCUMENT_ID);
  const answer = await retry(() => generateAnswer(buildPrompt(question, ranked, "")));
  if (!/\[\d+(?:\s*,\s*\d+)*\]/.test(answer)) throw new Error(`Answer to "${question}" has no [n] citation.`);
  // eslint-disable-next-line @typescript-eslint/no-unused-vars -- strip the full text from stored sources
  const sources = ranked.map(({ content, ...s }) => s);
  answered.push({ id: `${DOCUMENT_ID}-q${i + 1}`, document_id: DOCUMENT_ID, position: i, question, answer, sources });
  console.log(`\nQ${i + 1}: ${question}\nTop pages: ${sources.map((s) => s.page).join(", ")}\n${answer}`);
}

// Delete any previous sample (chunks and sample_questions cascade) and its file.
const old = must(await db.from("documents").select("id, file_path").eq("is_sample", true));
if (old.length) {
  must(await db.storage.from("samples").remove(old.map((d) => d.file_path)));
  must(await db.from("documents").delete().eq("is_sample", true));
  console.log(`Removed ${old.length} old sample(s): ${old.map((d) => d.id).join(", ")}`);
}

const filePath = `${DOCUMENT_ID}.pdf`;
must(await db.storage.from("samples").upload(filePath, bytes, { contentType: "application/pdf", upsert: true }));
must(await db.from("documents").insert({
  id: DOCUMENT_ID, user_id: null, file_name: FILE_NAME, file_path: filePath, kind, text, is_sample: true,
}));

// eslint-disable-next-line @typescript-eslint/no-unused-vars -- join-only fields, not chunks columns
must(await db.from("chunks").insert(rows.map(({ document_file_name, kind, ...row }) => row)));

must(await db.from("sample_questions").insert(answered));

console.log(`\nSeeded ${DOCUMENT_ID}: ${rows.length} chunks, ${questions.length} questions.`);
