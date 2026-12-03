import type { SupabaseClient } from "@supabase/supabase-js";
import type { DocKind } from "./extract.ts";

export type DocumentRow = {
  id: string;
  file_name: string;
  file_path: string;
  kind: DocKind;
  created_at: string;
};

export type ChunkRow = {
  id: string;
  document_id: string;
  document_file_name: string;
  kind: DocKind;
  chunk_index: number;
  content: string;
  page: number | null;
  section: string | null;
  start_offset: number;
  end_offset: number;
  embedding: number[];
  created_at: string;
};

export type ChatRow = {
  id: string;
  title: string;
  active_document_id: string | null;
  created_at: string;
  updated_at: string;
};

export type MessageRow = {
  id: string;
  chat_id: string;
  role: "user" | "assistant";
  content: string;
  sources: unknown;
  created_at: string;
};

function unwrap<T>({ data, error }: { data: T; error: { message: string } | null }): T {
  if (error) throw new Error(error.message);
  return data;
}

export async function insertDocument(db: SupabaseClient, document: DocumentRow & { text: string }) {
  unwrap(await db.from("documents").insert(document));
}

export async function insertChunks(
  db: SupabaseClient,
  chunks: Array<Omit<ChunkRow, "document_file_name" | "kind">>
) {
  unwrap(await db.from("chunks").insert(chunks));
}

export async function listDocuments(db: SupabaseClient): Promise<DocumentRow[]> {
  return unwrap(
    await db
      .from("documents")
      .select("id, file_name, file_path, kind, created_at")
      .eq("is_sample", false) // RLS also lets everyone read sample rows; this list is own files only.
      .order("created_at", { ascending: false })
  ) as DocumentRow[];
}

export async function getDocument(
  db: SupabaseClient,
  documentId: string
): Promise<DocumentRow | undefined> {
  const data = unwrap(
    await db
      .from("documents")
      .select("id, file_name, file_path, kind, created_at")
      .eq("id", documentId)
      .maybeSingle()
  );
  return (data as DocumentRow | null) ?? undefined;
}

export async function listChunks(db: SupabaseClient): Promise<ChunkRow[]> {
  const rows = unwrap(
    await db
      .from("chunks")
      .select("id, document_id, chunk_index, content, page, section, start_offset, end_offset, embedding, created_at, documents!inner(file_name, kind)")
      .order("created_at", { ascending: false })
  ) as unknown as Array<Omit<ChunkRow, "document_file_name" | "kind"> & {
    documents: { file_name: string; kind: DocKind };
  }>;

  return rows.map(({ documents, ...chunk }) => ({
    ...chunk,
    document_file_name: documents.file_name,
    kind: documents.kind,
  }));
}

export async function createChat(db: SupabaseClient, chat: ChatRow) {
  unwrap(await db.from("chats").insert(chat));
}

export async function updateChatTimestamp(
  db: SupabaseClient,
  chatId: string,
  updatedAt: string
) {
  unwrap(await db.from("chats").update({ updated_at: updatedAt }).eq("id", chatId));
}

export async function getChat(
  db: SupabaseClient,
  chatId: string
): Promise<ChatRow | undefined> {
  const data = unwrap(
    await db
      .from("chats")
      .select("id, title, active_document_id, created_at, updated_at")
      .eq("id", chatId)
      .maybeSingle()
  );
  return (data as ChatRow | null) ?? undefined;
}

export async function insertMessage(db: SupabaseClient, message: MessageRow) {
  unwrap(await db.from("messages").insert(message));
}

export async function listMessages(
  db: SupabaseClient,
  chatId: string
): Promise<MessageRow[]> {
  return unwrap(
    await db
      .from("messages")
      .select("id, chat_id, role, content, sources, created_at")
      .eq("chat_id", chatId)
      .order("created_at")
  ) as MessageRow[];
}
