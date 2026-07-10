import Database from "better-sqlite3";
  import fs from "node:fs";
  import path from "node:path";

  const dataDir = path.join(process.cwd(), "data");
  const dbPath = path.join(dataDir, "rag.db");

  fs.mkdirSync(dataDir, { recursive: true });

  const db = new Database(dbPath);

  db.pragma("journal_mode = WAL");
  db.pragma("foreign_keys = ON");

  db.exec(`
    CREATE TABLE IF NOT EXISTS documents (
      id TEXT PRIMARY KEY,
      file_name TEXT NOT NULL,
      file_path TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS chunks (
      id TEXT PRIMARY KEY,
      document_id TEXT NOT NULL,
      chunk_index INTEGER NOT NULL,
      content TEXT NOT NULL,
      embedding TEXT NOT NULL,
      created_at TEXT NOT NULL,
      FOREIGN KEY (document_id) REFERENCES documents(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS chats (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      active_document_id TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      FOREIGN KEY (active_document_id) REFERENCES documents(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS messages (
      id TEXT PRIMARY KEY,
      chat_id TEXT NOT NULL,
      role TEXT NOT NULL CHECK (role IN ('user', 'assistant')),
      content TEXT NOT NULL,
      sources TEXT,
      created_at TEXT NOT NULL,
      FOREIGN KEY (chat_id) REFERENCES chats(id) ON DELETE CASCADE
    );
  `);

  export type DocumentRow = {
    id: string;
    file_name: string;
    file_path: string;
    created_at: string;
  };

  export type ChunkRow = {
    id: string;
    document_id: string;
    document_file_name: string;
    chunk_index: number;
    content: string;
    embedding: string;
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
    sources: string | null;
    created_at: string;
  };

  export function insertDocument(document: DocumentRow) {
    db.prepare(`
      INSERT INTO documents (id, file_name, file_path, created_at)
      VALUES (@id, @file_name, @file_path, @created_at)
    `).run(document);
  }

  export function insertChunk(chunk: Omit<ChunkRow, "document_file_name">) {
    db.prepare(`
      INSERT INTO chunks (id, document_id, chunk_index, content, embedding, created_at)
      VALUES (@id, @document_id, @chunk_index, @content, @embedding, @created_at)
    `).run(chunk);
  }

  export function listDocuments(): DocumentRow[] {
    return db
      .prepare(
        `
        SELECT id, file_name, file_path, created_at
        FROM documents
        ORDER BY created_at DESC
      `
      )
      .all() as DocumentRow[];
  }

  export function getDocument(documentId: string): DocumentRow | undefined {
    return db
      .prepare(
        `
        SELECT id, file_name, file_path, created_at
        FROM documents
        WHERE id = ?
      `
      )
      .get(documentId) as DocumentRow | undefined;
  }

  export function listChunks(): ChunkRow[] {
    return db
      .prepare(
        `
        SELECT
          chunks.id,
          chunks.document_id,
          documents.file_name AS document_file_name,
          chunks.chunk_index,
          chunks.content,
          chunks.embedding,
          chunks.created_at
        FROM chunks
        JOIN documents ON documents.id = chunks.document_id
        ORDER BY chunks.created_at DESC
      `
      )
      .all() as ChunkRow[];
  }

  export function createChat(chat: ChatRow) {
    db.prepare(`
      INSERT INTO chats (id, title, active_document_id, created_at, updated_at)
      VALUES (@id, @title, @active_document_id, @created_at, @updated_at)
    `).run(chat);
  }

  export function updateChatTimestamp(chatId: string, updatedAt: string) {
    db.prepare(`
      UPDATE chats
      SET updated_at = ?
      WHERE id = ?
    `).run(updatedAt, chatId);
  }

  export function listChats(): ChatRow[] {
    return db
      .prepare(
        `
        SELECT id, title, active_document_id, created_at, updated_at
        FROM chats
        ORDER BY updated_at DESC
      `
      )
      .all() as ChatRow[];
  }

  export function getChat(chatId: string): ChatRow | undefined {
    return db
      .prepare(
        `
        SELECT id, title, active_document_id, created_at, updated_at
        FROM chats
        WHERE id = ?
      `
      )
      .get(chatId) as ChatRow | undefined;
  }

  export function deleteChat(chatId: string) {
    db.prepare(`
      DELETE FROM chats
      WHERE id = ?
    `).run(chatId);
  }

  export function insertMessage(message: MessageRow) {
    db.prepare(`
      INSERT INTO messages (id, chat_id, role, content, sources, created_at)
      VALUES (@id, @chat_id, @role, @content, @sources, @created_at)
    `).run(message);
  }

  export function listMessages(chatId: string): MessageRow[] {
    return db
      .prepare(
        `
        SELECT id, chat_id, role, content, sources, created_at
        FROM messages
        WHERE chat_id = ?
        ORDER BY created_at ASC
      `
      )
      .all(chatId) as MessageRow[];
  }
