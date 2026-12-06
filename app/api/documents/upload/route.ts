import { nanoid } from "nanoid";
import { NextResponse } from "next/server";
import { chunkUnits } from "@/lib/chunk";
import { insertChunks, insertDocument } from "@/lib/db";
import { detectKind, extractDocument } from "@/lib/extract";
import { embedTexts } from "@/lib/gemini";
import { createClient } from "@/lib/supabase/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_FILE_SIZE = 5 * 1024 * 1024;
const MAX_CHUNKS = 80; // ~25 pages; keeps one upload under the free embedding limits (100 req, 30k tokens per minute)
const NO_TEXT = "No readable text found in this file.";
const UNREADABLE = "Couldn't read this file. Is it a valid PDF, Word, Markdown or text file?";

const err = (error: string, status: number, extra?: object) =>
  NextResponse.json({ error, ...extra }, { status });

export async function POST(request: Request) {
  try {
    const db = await createClient();
    const { data: auth } = await db.auth.getClaims();

    if (!auth?.claims?.sub) return err("Sign in required.", 401);

    const formData = await request.formData();
    const file = formData.get("file");

    if (!(file instanceof File)) return err("File is required.", 400);
    if (file.size > MAX_FILE_SIZE) return err("Files are limited to 5 MB for this demo.", 413);

    const buffer = Buffer.from(await file.arrayBuffer());

    let kind;
    try {
      kind = detectKind(buffer, file.name);
    } catch (e) {
      return err(e instanceof Error ? e.message : "Unsupported or mismatched file type.", 400);
    }

    const { data: quota, error: quotaError } = await db.rpc("consume_upload");
    if (quotaError) throw quotaError;
    if (quota !== "ok") {
      return err(
        quota === "global_limit"
          ? "The demo has hit its daily upload limit. Try again tomorrow."
          : "Upload limit reached for this demo.",
        429,
        { reason: quota },
      );
    }

    let extracted;
    try {
      extracted = await extractDocument(buffer, file.name);
    } catch (e) {
      return err(e instanceof Error && e.message === NO_TEXT ? NO_TEXT : UNREADABLE, 400);
    }

    const chunks = chunkUnits(extracted.units);
    if (chunks.length === 0) return err(NO_TEXT, 400);
    if (chunks.length > MAX_CHUNKS) return err("The free demo takes files up to about 25 pages. This one is too long.", 413);

    const embeddings = await embedTexts(
      chunks.map((c) => c.content),
      "document",
    );

    const documentId = nanoid();
    const createdAt = new Date().toISOString();
    const safeFileName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
    const filePath = `${auth.claims.sub}/${documentId}-${safeFileName}`;

    const { error: uploadError } = await db.storage
      .from("documents")
      .upload(filePath, buffer, { contentType: file.type || "application/octet-stream" });
    if (uploadError) throw uploadError;

    try {
      await insertDocument(db, {
        id: documentId,
        file_name: file.name,
        file_path: filePath,
        kind,
        text: extracted.text,
        created_at: createdAt,
      });
      await insertChunks(
        db,
        chunks.map((chunk, i) => ({
          id: nanoid(),
          document_id: documentId,
          chunk_index: chunk.index,
          content: chunk.content,
          page: chunk.page,
          section: chunk.section,
          start_offset: chunk.start,
          end_offset: chunk.end,
          embedding: embeddings[i],
          created_at: createdAt,
        })),
      );
    } catch (error) {
      await Promise.all([
        db.storage.from("documents").remove([filePath]),
        db.from("documents").delete().eq("id", documentId),
      ]);
      throw error;
    }

    return NextResponse.json({
      document: { id: documentId, fileName: file.name, kind, chunks: chunks.length },
    });
  } catch (error) {
    console.error(error);
    return err("Failed to upload and index file.", 500);
  }
}
