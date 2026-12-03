import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// documents.id is text: nanoid for uploads, short slugs for seeded samples.
const VALID_ID = /^[A-Za-z0-9_-]{1,64}$/;

// RLS decides: the caller's own documents or a sample; anything else is 404.
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    if (!VALID_ID.test(id)) return NextResponse.json({ error: "Document not found." }, { status: 404 });
    const db = await createClient();
    const { data, error } = await db.from("documents").select("kind, file_name, text").eq("id", id).maybeSingle();
    if (error) throw error;
    if (!data) return NextResponse.json({ error: "Document not found." }, { status: 404 });
    return NextResponse.json({ kind: data.kind, fileName: data.file_name, text: data.text });
  } catch (error) {
    console.error(error);
    return NextResponse.json({ error: "Failed to load document." }, { status: 500 });
  }
}
