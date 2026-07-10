import { NextResponse } from "next/server";
  import { listDocuments } from "@/lib/db";

  export const runtime = "nodejs";
  export const dynamic = "force-dynamic";

  export async function GET() {
    try {
      const documents = listDocuments().map((document) => ({
        id: document.id,
        fileName: document.file_name,
        createdAt: document.created_at,
      }));

      return NextResponse.json({ documents });
    } catch (error) {
      console.error(error);

      return NextResponse.json(
        {
          error:
            error instanceof Error
              ? error.message
              : "Failed to load documents.",
        },
        { status: 500 }
      );
    }
  }
