  import { nanoid } from "nanoid";
  import { NextResponse } from "next/server";
  import { chunkText } from "@/lib/chunk";
  import { insertChunks, insertDocument } from "@/lib/db";
  import { embedText } from "@/lib/gemini";
  import { isPdf } from "@/lib/file";
  import { extractPdfText } from "@/lib/pdf";
  import { createClient } from "@/lib/supabase/server";

  export const runtime = "nodejs";
  export const dynamic = "force-dynamic";

  const MAX_FILE_SIZE = 5 * 1024 * 1024;
  const MAX_CHUNKS = 30;

  export async function POST(request: Request) {
    try {
      const db = await createClient();
      const { data: auth } = await db.auth.getClaims();

      if (!auth?.claims?.sub) {
        return NextResponse.json({ error: "Sign in required." }, { status: 401 });
      }

      const formData = await request.formData();
      const file = formData.get("file");

      if (!(file instanceof File)) {
        return NextResponse.json(
          { error: "PDF file is required." },
          { status: 400 }
        );
      }

      if (file.type !== "application/pdf") {
        return NextResponse.json(
          { error: "Only PDF files are supported." },
          { status: 400 }
        );
      }

      if (file.size > MAX_FILE_SIZE) {
        return NextResponse.json(
          { error: "PDFs are limited to 5 MB for this demo." },
          { status: 413 }
        );
      }

      const { count, error: countError } = await db
        .from("documents")
        .select("id", { count: "exact", head: true });

      if (countError) throw countError;
      if ((count ?? 0) >= 1) {
        return NextResponse.json(
          { error: "This demo allows one PDF per account." },
          { status: 409 }
        );
      }

      const documentId = nanoid();
      const createdAt = new Date().toISOString();

      const safeFileName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
      const filePath = `${auth.claims.sub}/${documentId}-${safeFileName}`;

      const buffer = Buffer.from(await file.arrayBuffer());
      if (!isPdf(buffer)) {
        return NextResponse.json(
          { error: "The uploaded file is not a valid PDF." },
          { status: 400 }
        );
      }

      const text = await extractPdfText(buffer);
      const chunks = chunkText(text);

      if (chunks.length === 0) {
        return NextResponse.json(
          { error: "No readable chunks were found in this PDF." },
          { status: 400 }
        );
      }

      if (chunks.length > MAX_CHUNKS) {
        return NextResponse.json(
          { error: "This PDF is too long for the free demo." },
          { status: 413 }
        );
      }

      const indexedChunks = [];
      for (const chunk of chunks) {
        const embedding = await embedText(chunk.content, "document");
        indexedChunks.push({
          id: nanoid(),
          document_id: documentId,
          chunk_index: chunk.index,
          content: chunk.content,
          embedding,
          created_at: createdAt,
        });
      }

      const { error: uploadError } = await db.storage
        .from("documents")
        .upload(filePath, buffer, { contentType: "application/pdf" });

      if (uploadError) throw uploadError;

      try {
        await insertDocument(db, {
          id: documentId,
          file_name: file.name,
          file_path: filePath,
          created_at: createdAt,
        });
        await insertChunks(db, indexedChunks);
      } catch (error) {
        await Promise.all([
          db.storage.from("documents").remove([filePath]),
          db.from("documents").delete().eq("id", documentId),
        ]);
        throw error;
      }

      return NextResponse.json({
        document: {
          id: documentId,
          fileName: file.name,
          chunks: chunks.length,
        },
      });
    } catch (error) {
      console.error(error);

      return NextResponse.json(
        { error: "Failed to upload and index PDF." },
        { status: 500 }
      );
    }
  }
