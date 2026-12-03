  import { NextResponse } from "next/server";
  import { listDocuments } from "@/lib/db";
  import { createClient } from "@/lib/supabase/server";

  export const runtime = "nodejs";
  export const dynamic = "force-dynamic";

  export async function GET() {
    try {
      const db = await createClient();
      const { data } = await db.auth.getClaims();

      if (!data?.claims) {
        return NextResponse.json({ error: "Sign in required." }, { status: 401 });
      }

      const documents = (await listDocuments(db)).map((document) => ({
        id: document.id,
        fileName: document.file_name,
        kind: document.kind,
        createdAt: document.created_at,
      }));

      return NextResponse.json({ documents });
    } catch (error) {
      console.error(error);

      return NextResponse.json(
        { error: "Failed to load documents." },
        { status: 500 }
      );
    }
  }
