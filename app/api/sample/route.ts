import { createClient } from "@supabase/supabase-js";
import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Cookie-less anon client: works without a session and never creates one.
export async function GET() {
  try {
    const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, {
      auth: { persistSession: false },
    });

    const { data: doc, error } = await db
      .from("documents")
      .select("id, file_name, kind")
      .eq("is_sample", true)
      .order("created_at")
      .limit(1)
      .maybeSingle();
    if (error) throw error;
    if (!doc) return NextResponse.json({ document: null, questions: [] });

    const { data: questions, error: qError } = await db
      .from("sample_questions")
      .select("id, question, answer, sources")
      .eq("document_id", doc.id)
      .order("position");
    if (qError) throw qError;

    return NextResponse.json({
      document: {
        id: doc.id,
        fileName: doc.file_name,
        kind: doc.kind,
        isSample: true,
        url: db.storage.from("samples").getPublicUrl(`${doc.id}.pdf`).data.publicUrl,
      },
      questions: questions.map((q) => ({ ...q, sources: q.sources ?? [] })),
    });
  } catch (error) {
    console.error(error);
    return NextResponse.json({ error: "Failed to load the sample." }, { status: 500 });
  }
}
