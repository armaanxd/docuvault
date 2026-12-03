// Imported by client components: keep to pure modules only.
import type { ChunkRow } from "./db.ts";
import type { DocKind } from "./extract.ts";
import { cosineSimilarity } from "./vector.ts";

export type Source = {
  n: number;
  documentId: string;
  documentFileName: string;
  kind: DocKind;
  page: number | null;
  section: string | null;
  start: number;
  end: number;
  preview: string;
  score: number;
  isActiveDocument: boolean;
};

// content is the full chunk for the prompt; strip it before sending sources to the client.
export type RankedSource = Source & { content: string };

const ACTIVE_BOOST = 0.12;

export function rankChunks(
  query: number[],
  chunks: ChunkRow[],
  activeDocumentId: string | null,
  k = 6,
): RankedSource[] {
  return chunks
    .map((c) => {
      const isActiveDocument = c.document_id === activeDocumentId;
      return {
        documentId: c.document_id,
        documentFileName: c.document_file_name,
        kind: c.kind,
        page: c.page,
        section: c.section,
        start: c.start_offset,
        end: c.end_offset,
        preview: c.content.slice(0, 320),
        content: c.content,
        score: cosineSimilarity(query, c.embedding) + (isActiveDocument ? ACTIVE_BOOST : 0),
        isActiveDocument,
      };
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, k)
    .map((s, i) => ({ ...s, n: i + 1 }));
}

export function sourceLabel(s: Source, multiFile: boolean): string {
  const where =
    s.page !== null ? `p. ${s.page}` : s.section ? (s.section.startsWith("¶") ? s.section : `§ ${s.section}`) : "";
  if (!multiFile) return where;
  const name = s.documentFileName.replace(/\.[^.]+$/, "").slice(0, 16);
  return where ? `${name} ${where}` : name;
}

export function buildPrompt(question: string, sources: Array<Source & { content?: string }>, history: string): string {
  const multiFile = new Set(sources.map((s) => s.documentId)).size > 1;
  const context = sources
    .map((s) => `[${s.n}] (${s.documentFileName}, ${sourceLabel(s, multiFile)})${s.isActiveDocument ? " [active document]" : ""}\n${s.content ?? s.preview}`)
    .join("\n\n---\n\n");

  return `
You are DocuVault, a source-backed document research assistant.

Answer the user's question using only the provided document context.
Prioritize sources marked as active document when they are relevant.
If the active document does not contain the answer but another uploaded document does, answer from the other document and clearly cite that source.
If the uploaded documents do not contain enough information, say so clearly.
Write plain prose with no Markdown: no asterisks, headings or bold. A short list is fine as lines starting with "• ".
Be concise and accurate. Cite sources only as [n] or [n, m] using the numbers below, for example [1] or [2, 3]. Never write "Source 1" or any other citation format.

Recent Chat History:
${history || "No previous messages."}

Document Context:
${context}

Question:
${question}

Answer:
`.trim();
}

// Drops [n] / [n, m] markers so old source numbers are not reused for a new source set.
export function stripCitations(text: string): string {
  return text.replace(/\s*\[\d+(?:\s*,\s*\d+)*\]/g, "");
}
