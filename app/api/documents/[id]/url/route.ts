import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// documents.id is text: nanoid for uploads, short slugs for seeded samples.
const VALID_ID = /^[A-Za-z0-9_-]{1,64}$/;

const notFound = () => NextResponse.json({ error: "Document not found." }, { status: 404 });

// Own PDFs only; the sample PDF's URL comes from /api/sample (public bucket).
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    if (!VALID_ID.test(id)) return NextResponse.json({ error: "Document not found." }, { status: 404 });
    const db = await createClient();
    const { data: auth } = await db.auth.getClaims();
    const userId = auth?.claims?.sub;
    if (!userId) return notFound();

    const { data, error } = await db
      .from("documents")
      .select("file_path, kind")
      .eq("id", id)
      .eq("user_id", userId)
      .maybeSingle();
    if (error) throw error;
    if (!data || data.kind !== "pdf") return notFound();

    const { data: signed, error: signError } = await db.storage.from("documents").createSignedUrl(data.file_path, 600);
    if (signError) throw signError;
    return NextResponse.json({ url: signed.signedUrl });
  } catch (error) {
    console.error(error);
    return NextResponse.json({ error: "Failed to load document." }, { status: 500 });
  }
}
