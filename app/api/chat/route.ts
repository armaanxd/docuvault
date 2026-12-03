import { nanoid } from "nanoid";
import { NextResponse } from "next/server";
import { z } from "zod";
import {
  createChat,
  getChat,
  getDocument,
  insertMessage,
  listChunks,
  listMessages,
  updateChatTimestamp,
} from "@/lib/db";
import { embedText, streamAnswer } from "@/lib/gemini";
import { buildPrompt, rankChunks, stripCitations } from "@/lib/retrieval";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const chatSchema = z.object({
  question: z.string().trim().min(1).max(1000),
  chatId: z.string().nullable().optional(),
  activeDocumentId: z.string().nullable().optional(),
});

const INTERRUPTED = "\n\n[Answer interrupted. Try again.]";

// Failure here must not turn into a 500; the user already has a 502/interruption to see.
async function refundQuestion(userId: string) {
  try {
    const { error } = await createAdminClient().rpc("refund_question", { p_user_id: userId });
    if (error) throw error;
  } catch (error) {
    console.error("Failed to refund question quota", error);
  }
}

export async function POST(request: Request) {
  try {
    const db = await createClient();
    const { data: auth } = await db.auth.getClaims();
    const userId = auth?.claims?.sub;

    if (!userId) {
      return NextResponse.json({ error: "Sign in required." }, { status: 401 });
    }

    const parsed = chatSchema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json({ error: "Enter a question of up to 1000 characters." }, { status: 400 });
    }
    const { question, chatId, activeDocumentId } = parsed.data;

    const now = new Date().toISOString();
    const resolvedChatId = chatId ?? nanoid();
    // A new chat is only created after the answer streams, so failures leave no empty chat behind.
    const chat = chatId ? await getChat(db, chatId) : undefined;

    const preferredDocumentId = activeDocumentId ?? chat?.active_document_id ?? null;
    if (preferredDocumentId && !(await getDocument(db, preferredDocumentId))) {
      return NextResponse.json({ error: "Selected document was not found." }, { status: 404 });
    }

    const chunks = await listChunks(db);
    if (chunks.length === 0) {
      return NextResponse.json(
        { error: "Upload a file or pick the sample before asking." },
        { status: 400 },
      );
    }

    const { data: quota, error: quotaError } = await db.rpc("consume_question");
    if (quotaError) throw quotaError;
    if (quota !== "ok") {
      return NextResponse.json(
        {
          error:
            quota === "global_limit"
              ? "The demo has hit its daily question limit. Try again tomorrow."
              : "Daily question limit reached. Try again tomorrow.",
          reason: quota,
        },
        { status: 429 },
      );
    }

    // Quota is spent from here: any failure before the first token refunds it.
    let answer: AsyncGenerator<string>;
    let first: string;
    let sources;
    try {
      const ranked = rankChunks(await embedText(question, "query"), chunks, preferredDocumentId);
      const history = (chat ? await listMessages(db, resolvedChatId) : [])
        .slice(-6)
        .map((m) => `${m.role.toUpperCase()}: ${m.role === "assistant" ? stripCitations(m.content) : m.content}`)
        .join("\n\n");
      // eslint-disable-next-line @typescript-eslint/no-unused-vars -- strip the full text from client sources
      sources = ranked.map(({ content, ...s }) => s);
      answer = streamAnswer(buildPrompt(question, ranked, history));
      const next = await answer.next();
      if (next.done) throw new Error("Gemini returned no answer.");
      first = next.value;
    } catch (error) {
      console.error(error);
      await refundQuestion(userId);
      return NextResponse.json({ error: "The AI service failed. Try again." }, { status: 502 });
    }

    const encoder = new TextEncoder();
    let cancelled = false;
    const body = new ReadableStream<Uint8Array>({
      async start(controller) {
        let full = first;
        try {
          controller.enqueue(encoder.encode(`${JSON.stringify({ chatId: resolvedChatId, sources })}\n${first}`));
          for await (const delta of answer) {
            full += delta;
            controller.enqueue(encoder.encode(delta));
          }
        } catch (error) {
          if (cancelled) return; // client left: not an upstream failure, no refund
          console.error(error);
          await refundQuestion(userId);
          controller.enqueue(encoder.encode(INTERRUPTED));
          controller.close();
          return;
        }

        try {
          if (!chat) {
            const title = question.length > 64 ? `${question.slice(0, 64).trim()}...` : question;
            await createChat(db, {
              id: resolvedChatId,
              title,
              active_document_id: activeDocumentId ?? null,
              created_at: now,
              updated_at: now,
            });
          }
          await insertMessage(db, {
            id: nanoid(),
            chat_id: resolvedChatId,
            role: "user",
            content: question,
            sources: null,
            created_at: now,
          });
          await insertMessage(db, {
            id: nanoid(),
            chat_id: resolvedChatId,
            role: "assistant",
            content: full,
            sources,
            created_at: new Date().toISOString(),
          });
          await updateChatTimestamp(db, resolvedChatId, new Date().toISOString());
        } catch (error) {
          console.error("Failed to save chat messages", error);
        }
        if (!cancelled) controller.close();
      },
      cancel() {
        cancelled = true;
        return answer.return(undefined).then(() => {});
      },
    });

    return new Response(body, {
      headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" },
    });
  } catch (error) {
    console.error(error);
    return NextResponse.json({ error: "Failed to answer question." }, { status: 500 });
  }
}
