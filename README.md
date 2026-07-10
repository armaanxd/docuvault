<div align="center">

<img width="100%" src="https://capsule-render.vercel.app/api?type=waving&height=220&color=0:020617,35:312E81,70:6D28D9,100:111827&text=DocuVault&fontColor=FFFFFF&fontSize=64&fontAlignY=38&desc=Private%20PDF%20RAG%20Search%20Powered%20by%20Local%20AI&descSize=18&descAlignY=58&animation=fadeIn" alt="DocuVault banner" />

<a href="https://git.io/typing-svg">
  <img src="https://readme-typing-svg.demolab.com?font=Inter&weight=600&size=22&duration=2600&pause=850&color=A78BFA&center=true&vCenter=true&width=900&lines=Upload+PDFs.+Ask+Questions.+Inspect+Sources.;Local-first+RAG+with+Ollama+and+SQLite.;Dockerized+Next.js+Document+Intelligence+Workspace." alt="Typing SVG" />
</a>

<br />
<br />

<img src="https://img.shields.io/badge/Next.js-16-111827?style=for-the-badge&logo=nextdotjs&logoColor=white" alt="Next.js" />
<img src="https://img.shields.io/badge/TypeScript-5-312E81?style=for-the-badge&logo=typescript&logoColor=white" alt="TypeScript" />
<img src="https://img.shields.io/badge/Ollama-Local%20AI-6D28D9?style=for-the-badge&logo=ollama&logoColor=white" alt="Ollama" />
<img src="https://img.shields.io/badge/SQLite-Local%20Storage-4F46E5?style=for-the-badge&logo=sqlite&logoColor=white" alt="SQLite" />
<img src="https://img.shields.io/badge/Docker-Ready-2563EB?style=for-the-badge&logo=docker&logoColor=white" alt="Docker" />

<br />
<br />

<a href="https://github.com/armaanxd/docuvault">
  <img src="https://img.shields.io/badge/Repository-18181B?style=flat-square&logo=github&logoColor=white" alt="Repository" />
</a>
<img src="https://img.shields.io/badge/Privacy-Local--First-7C3AED?style=flat-square" alt="Local first" />
<img src="https://img.shields.io/badge/Model-Llama%203.1-A78BFA?style=flat-square" alt="Llama 3.1" />
<img src="https://img.shields.io/badge/Embeddings-nomic--embed--text-60A5FA?style=flat-square" alt="nomic embed text" />

<br />
<br />

<img width="100%" src="./public/docuvault-preview.svg" alt="DocuVault project preview" />

</div>

---

## Overview

**DocuVault** is a local-first document intelligence workspace for private PDF search. It lets users upload PDF files, index their content, ask natural-language questions, and receive source-backed answers generated through a local Ollama model.

The app is designed as a practical RAG system rather than a simple chatbot: documents are parsed, chunked, embedded, stored, retrieved by semantic similarity, and passed into a local LLM with source context.

---

## Product Highlights

<table>
  <tr>
    <td><strong>Private by Design</strong></td>
    <td>PDFs, extracted chunks, embeddings, and chat history stay in local SQLite storage.</td>
  </tr>
  <tr>
    <td><strong>Local AI Pipeline</strong></td>
    <td>Uses Ollama for both embeddings and response generation, avoiding external AI APIs.</td>
  </tr>
  <tr>
    <td><strong>Source-Backed Answers</strong></td>
    <td>Returns evidence cards so users can inspect which chunks supported the answer.</td>
  </tr>
  <tr>
    <td><strong>Active Document Priority</strong></td>
    <td>Prioritizes the currently selected PDF while still allowing fallback to older indexed files.</td>
  </tr>
  <tr>
    <td><strong>Dockerized Runtime</strong></td>
    <td>Ships with Dockerfile and Docker Compose support for reproducible local deployment.</td>
  </tr>
</table>

---

## Feature Matrix

| Capability | Status | Implementation |
|---|---:|---|
| PDF upload | Complete | Next.js route handler with local file storage |
| Text extraction | Complete | `pdf-parse` |
| Chunking | Complete | Overlapping text chunks |
| Embeddings | Complete | Ollama `nomic-embed-text` |
| Vector search | Complete | Local cosine similarity |
| Answer generation | Complete | Ollama `llama3.1` |
| Source citations | Complete | Ranked source cards |
| Active document priority | Complete | Score boosting for selected document |
| Chat persistence | Complete | SQLite chats and messages tables |
| Docker support | Complete | Multi-stage Dockerfile and Compose |
| Authentication | Planned | Per-user isolation is on the roadmap |
| OCR | Planned | For scanned/image-only PDFs |

---

## Tech Stack

<div align="center">

| Layer | Technology |
|---|---|
| Frontend | Next.js 16, React 19, TypeScript, Tailwind CSS |
| Backend | Next.js App Router API Routes |
| Local AI | Ollama |
| Chat Model | Llama 3.1 |
| Embeddings | nomic-embed-text |
| PDF Processing | pdf-parse |
| Database | SQLite with better-sqlite3 |
| Retrieval | Cosine similarity over local embeddings |
| Containerization | Docker, Docker Compose |

</div>

---

## Architecture

```mermaid
flowchart TD
    A[PDF Upload] --> B[Store PDF Locally]
    B --> C[Extract Text]
    C --> D[Split Into Chunks]
    D --> E[Generate Embeddings with Ollama]
    E --> F[(SQLite: Documents + Chunks)]

    G[User Question] --> H[Question Embedding]
    H --> I[Cosine Similarity Search]
    F --> I
    I --> J[Ranked Context Selection]
    J --> K[Ollama Llama 3.1]
    K --> L[Answer + Evidence Sources]
```

---

## Retrieval Behavior

DocuVault uses a current-document-first retrieval strategy.

| Scenario | Behavior |
|---|---|
| User uploads a new PDF | The new PDF becomes the active document automatically |
| User asks a question after upload | Chunks from the active document receive priority |
| Older PDF contains the better answer | The system can still retrieve from older indexed documents |
| User selects an older PDF | That PDF becomes the active search context |

This prevents newly asked questions from accidentally leaning on stale context while preserving cross-document search when it is relevant.

---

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

---

## Quick Start

<details open>
<summary><strong>1. Install Ollama Models</strong></summary>

```bash
ollama pull nomic-embed-text
ollama pull llama3.1
```

Verify Ollama:

```bash
ollama list
```

</details>

<details open>
<summary><strong>2. Configure Environment</strong></summary>

Create `.env.local`:

```env
OLLAMA_BASE_URL=http://localhost:11434
OLLAMA_EMBEDDING_MODEL=nomic-embed-text
OLLAMA_CHAT_MODEL=llama3.1
```

</details>

<details open>
<summary><strong>3. Run Locally</strong></summary>

```bash
npm install
npm run dev
```

Open:

```text
http://localhost:3000
```

</details>

---

## Docker

Make sure Ollama is running on the host machine, then start DocuVault:

```bash
docker compose up --build
```

Open:

```text
http://localhost:3000
```

The Docker configuration uses:

```env
OLLAMA_BASE_URL=http://host.docker.internal:11434
```

This allows the containerized Next.js app to reach Ollama running on macOS.

---

## Production Build

```bash
npm run build
npm run start
```

Expected routes:

```text
/                       Static app shell
/api/documents          Document listing
/api/documents/upload   PDF upload and indexing
/api/chat               RAG chat endpoint
```

---

## Privacy Model

| Data | Storage |
|---|---|
| Uploaded PDFs | `data/uploads/` |
| SQLite database | `data/rag.db` |
| Extracted chunks | SQLite |
| Embeddings | SQLite |
| Chat history | SQLite |
| AI provider | Local Ollama |

The repository ignores local data files by default:

```gitignore
data/rag.db
data/rag.db-*
data/uploads/*
```

---

## Important Deployment Note

The current version is ideal for local use and portfolio demonstration. If deployed publicly without changes, all users would share the same SQLite database and document library.

Before public multi-user deployment, add:

- Authentication
- Per-user document ownership
- Per-user chat history
- Protected API routes
- Storage quotas and upload limits
- Safer hosted model infrastructure

---

## Roadmap

| Priority | Upgrade |
|---|---|
| High | User accounts and protected document storage |
| High | Per-user chat history and delete/rename chats |
| Medium | OCR support for scanned PDFs |
| Medium | Page-level source references |
| Medium | Document filters and collections |
| Advanced | Postgres + pgvector |
| Advanced | Cloud-hosted Ollama or hosted model gateway |

---

## Resume Summary

> Built **DocuVault**, a private PDF RAG search platform using Next.js, TypeScript, SQLite, Docker, and Ollama. Implemented PDF ingestion, chunking, local embeddings, cosine similarity retrieval, active-document prioritization, source-backed AI responses, and persistent chat history.

---

<div align="center">

<strong>Private documents. Local intelligence. Source-backed answers.</strong>

<br />
<br />

<img width="100%" src="https://capsule-render.vercel.app/api?type=waving&height=130&section=footer&color=0:111827,35:312E81,70:6D28D9,100:020617" alt="Footer banner" />

</div>
