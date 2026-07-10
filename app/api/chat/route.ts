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
  import { embedText, generateAnswer } from "@/lib/ollama";
  import { cosineSimilarity } from "@/lib/vector";

  export const runtime = "nodejs";
  export const dynamic = "force-dynamic";

  const chatSchema = z.object({
    question: z.string().min(1),
    chatId: z.string().nullable().optional(),
    activeDocumentId: z.string().nullable().optional(),
  });

  export async function POST(request: Request) {
    try {
      const body = await request.json();
      const { question, chatId, activeDocumentId } = chatSchema.parse(body);

      const now = new Date().toISOString();
      const resolvedChatId = chatId ?? nanoid();

      let chat = chatId ? getChat(chatId) : undefined;

      if (!chat) {
        const title =
          question.length > 64 ? `${question.slice(0, 64).trim()}...` : question;

        createChat({
          id: resolvedChatId,
          title,
          active_document_id: activeDocumentId ?? null,
          created_at: now,
          updated_at: now,
        });

        chat = getChat(resolvedChatId);
      }

      const preferredDocumentId =
        activeDocumentId ?? chat?.active_document_id ?? null;

      if (preferredDocumentId) {
        const document = getDocument(preferredDocumentId);

        if (!document) {
          return NextResponse.json(
            { error: "Selected document was not found." },
            { status: 404 }
          );
        }
      }

      const questionEmbedding = await embedText(question);
      const chunks = listChunks();

      if (chunks.length === 0) {
        return NextResponse.json(
          { error: "Upload a PDF before asking questions." },
          { status: 400 }
        );
      }

      const rankedChunks = chunks
        .map((chunk) => {
          const baseScore = cosineSimilarity(
            questionEmbedding,
            JSON.parse(chunk.embedding)
          );

          const activeBoost =
            preferredDocumentId && chunk.document_id === preferredDocumentId
              ? 0.12
              : 0;

          return {
            id: chunk.id,
            documentId: chunk.document_id,
            documentFileName: chunk.document_file_name,
            chunkIndex: chunk.chunk_index,
            content: chunk.content,
            score: baseScore + activeBoost,
            rawScore: baseScore,
            isActiveDocument: chunk.document_id === preferredDocumentId,
          };
        })
        .sort((a, b) => b.score - a.score)
        .slice(0, 6);

      const context = rankedChunks
        .map(
          (chunk, index) =>
            `Source ${index + 1}:
  Document: ${chunk.documentFileName}
  Document ID: ${chunk.documentId}
  Chunk: ${chunk.chunkIndex}
  Active Document: ${chunk.isActiveDocument ? "Yes" : "No"}
  Content:
  ${chunk.content}`
        )
        .join("\n\n---\n\n");

      const previousMessages = listMessages(resolvedChatId)
        .slice(-6)
        .map((message) => `${message.role.toUpperCase()}: ${message.content}`)
        .join("\n\n");

      const prompt = `
  You are DocuVault, a private local PDF research assistant.

  Answer the user's question using only the provided PDF context.
  Prioritize sources marked as Active Document when they are relevant.
  If the active document does not contain the answer but another uploaded document does, answer from the other document and clearly cite that source.
  If the uploaded documents do not contain enough information, say so clearly.
  Be concise, accurate, and cite sources using [Source 1], [Source 2], etc.

  Recent Chat History:
  ${previousMessages || "No previous messages."}

  PDF Context:
  ${context}

  Question:
  ${question}

  Answer:
  `.trim();

      const answer = await generateAnswer(prompt);

      const sources = rankedChunks.map((chunk, index) => ({
        label: `Source ${index + 1}`,
        documentId: chunk.documentId,
        documentFileName: chunk.documentFileName,
        chunkIndex: chunk.chunkIndex,
        preview: chunk.content.slice(0, 320),
        score: Number(chunk.score.toFixed(4)),
        rawScore: Number(chunk.rawScore.toFixed(4)),
        isActiveDocument: chunk.isActiveDocument,
      }));

      insertMessage({
        id: nanoid(),
        chat_id: resolvedChatId,
        role: "user",
        content: question,
        sources: null,
        created_at: now,
      });

      insertMessage({
        id: nanoid(),
        chat_id: resolvedChatId,
        role: "assistant",
        content: answer,
        sources: JSON.stringify(sources),
        created_at: new Date().toISOString(),
      });

      updateChatTimestamp(resolvedChatId, new Date().toISOString());

      return NextResponse.json({
        chatId: resolvedChatId,
        answer,
        sources,
      });
    } catch (error) {
      console.error(error);

      return NextResponse.json(
        {
          error:
            error instanceof Error
              ? error.message
              : "Failed to answer question.",
        },
        { status: 500 }
      );
    }
  }
