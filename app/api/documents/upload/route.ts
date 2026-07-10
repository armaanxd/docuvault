import fs from "node:fs/promises";
  import path from "node:path";
  import { nanoid } from "nanoid";
  import { NextResponse } from "next/server";
  import { chunkText } from "@/lib/chunk";
  import { insertChunk, insertDocument } from "@/lib/db";
  import { embedText } from "@/lib/ollama";
  import { extractPdfText } from "@/lib/pdf";

  export const runtime = "nodejs";
  export const dynamic = "force-dynamic";

  export async function POST(request: Request) {
    try {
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

      const documentId = nanoid();
      const createdAt = new Date().toISOString();

      const uploadsDir = path.join(process.cwd(), "data", "uploads");
      await fs.mkdir(uploadsDir, { recursive: true });

      const safeFileName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
      const filePath = path.join(uploadsDir, `${documentId}-${safeFileName}`);

      const buffer = Buffer.from(await file.arrayBuffer());
      await fs.writeFile(filePath, buffer);

      const text = await extractPdfText(buffer);
      const chunks = chunkText(text);

      if (chunks.length === 0) {
        return NextResponse.json(
          { error: "No readable chunks were found in this PDF." },
          { status: 400 }
        );
      }

      insertDocument({
        id: documentId,
        file_name: file.name,
        file_path: filePath,
        created_at: createdAt,
      });

      for (const chunk of chunks) {
        const embedding = await embedText(chunk.content);

        insertChunk({
          id: nanoid(),
          document_id: documentId,
          chunk_index: chunk.index,
          content: chunk.content,
          embedding: JSON.stringify(embedding),
          created_at: createdAt,
        });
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
        {
          error:
            error instanceof Error
              ? error.message
              : "Failed to upload and index PDF.",
        },
        { status: 500 }
      );
    }
  }
