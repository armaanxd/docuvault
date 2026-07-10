# DocuVault

Private PDF RAG search powered by local AI.

DocuVault is a local-first document intelligence app that lets you upload PDFs, index their contents, and ask natural-language questions with source-backed answers. It uses Ollama for local embeddings and answer generation, SQLite for persistence, and a Next.js dashboard for document search and chat.

## Features

- Upload and index text-based PDF documents
- Extract PDF text and split it into searchable chunks
- Generate local embeddings with Ollama
- Retrieve relevant chunks using cosine similarity
- Ask questions with source-backed AI answers
- Prioritize the currently selected document while still allowing fallback to older indexed files
- Store indexed documents, chunks, chats, and messages in SQLite
- Run locally with npm or inside Docker
- Keep uploaded PDFs and the SQLite database out of Git by default

## Tech Stack

| Layer | Technology |
|---|---|
| Framework | Next.js 16, React 19, TypeScript |
| Styling | Tailwind CSS |
| Local AI | Ollama |
| Chat Model | Llama 3.1 |
| Embeddings | nomic-embed-text |
| PDF Parsing | pdf-parse |
| Database | SQLite, better-sqlite3 |
| Retrieval | Local cosine similarity |
| Deployment | Docker, Docker Compose |

## Architecture

```text
PDF Upload
   |
   v
PDF Text Extraction
   |
   v
Chunking
   |
   v
Ollama Embeddings
   |
   v
SQLite Storage
   |
   v
Question Embedding -> Vector Search -> Context Selection -> Ollama Answer
```

## Project Structure

```text
app/
  api/
    chat/
      route.ts
    documents/
      route.ts
      upload/
        route.ts
  globals.css
  page.tsx

lib/
  chunk.ts
  db.ts
  ollama.ts
  pdf.ts
  vector.ts

data/
  uploads/

Dockerfile
docker-compose.yml
```

## Requirements

- Node.js 22+
- npm
- Ollama
- Docker Desktop, optional

Install Ollama models:

```bash
ollama pull nomic-embed-text
ollama pull llama3.1
```

Verify Ollama is available:

```bash
ollama list
```

## Environment Variables

Create `.env.local` in the project root:

```env
OLLAMA_BASE_URL=http://localhost:11434
OLLAMA_EMBEDDING_MODEL=nomic-embed-text
OLLAMA_CHAT_MODEL=llama3.1
```

For Docker on macOS, the compose file uses:

```env
OLLAMA_BASE_URL=http://host.docker.internal:11434
```

## Local Development

Install dependencies:

```bash
npm install
```

Run the development server:

```bash
npm run dev
```

Open:

```text
http://localhost:3000
```

## Docker

Make sure Ollama is running on your host machine, then start the app:

```bash
docker compose up --build
```

Open:

```text
http://localhost:3000
```

Stop the container:

```bash
Ctrl + C
```

Run again:

```bash
docker compose up
```

## Production Build

```bash
npm run build
npm run start
```

## Privacy Notes

DocuVault is designed as a local-first app. Uploaded PDFs, extracted chunks, vector embeddings, and chat history are stored locally in the `data/` directory.

The current version does not include user authentication. If deployed publicly, all users would share the same SQLite database unless an account system and per-user data isolation are added.

Do not upload sensitive documents to a public deployment without authentication, authorization, and user-specific storage.

## Current Limitations

- Scanned PDFs and image-only PDFs are not supported yet because OCR is not implemented
- Multi-user authentication is not implemented yet
- SQLite vector search is implemented manually with cosine similarity
- Public cloud deployment requires a hosted Ollama service or a hosted AI provider

## Roadmap

- User accounts and protected document storage
- Per-user chat history
- Delete and rename chats
- OCR for scanned PDFs
- Document-level filters
- Better source previews with page references
- Postgres + pgvector support
- Hosted deployment configuration

## Resume Summary

DocuVault is a private PDF RAG search platform built with Next.js, TypeScript, SQLite, Docker, and Ollama. It implements PDF ingestion, text chunking, local embeddings, semantic retrieval, active-document prioritization, source-backed AI responses, and persistent chat history.
