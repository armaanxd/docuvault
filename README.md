# DocuVault

Ask questions about your documents and get answers that cite the exact page or section they came from.

**Live demo: [docuvault-tope.vercel.app](https://docuvault-tope.vercel.app)**. No sign-up. Try a sample question on the built-in report, or upload your own file.

![Next.js](https://img.shields.io/badge/Next.js-16-1f1b16?style=flat-square&logo=nextdotjs)
![TypeScript](https://img.shields.io/badge/TypeScript-5-e8735a?style=flat-square&logo=typescript&logoColor=white)
![Supabase](https://img.shields.io/badge/Supabase-Postgres%20%2B%20Auth-f4a259?style=flat-square&logo=supabase&logoColor=white)
![Gemini](https://img.shields.io/badge/Gemini-embeddings%20%2B%20answers-d9576b?style=flat-square&logo=googlegemini&logoColor=white)

![DocuVault answering a question with page citations, the cited passage highlighted in the PDF viewer](docs/screenshot.png)

## What it does

- **Upload up to 3 files** (PDF, Word `.docx`, Markdown or plain text) and ask questions across all of them.
- **Every answer has numbered citations.** Click one and the document opens at the passage it came from.
- **It says when it doesn't know.** If the files don't cover a question, it says so instead of guessing.
- **Built-in sample:** a 15-page Congressional Research Service report on AI, with three example questions answered in advance.

## How it works

```mermaid
flowchart LR
    A[Upload] --> B[Extract text<br/>with page or section]
    B --> C[Chunk<br/>1,200 chars, 200 overlap]
    C --> D[Embed<br/>gemini-embedding-2]
    D --> E[(Supabase Postgres)]
    Q[Question] --> F[Embed question]
    F --> G[Cosine ranking<br/>+ active-file boost]
    E --> G
    G --> H[Top 6 chunks, numbered]
    H --> I[gemini-3.5-flash-lite<br/>streams a cited answer]
```

1. **Location-aware extraction.** PDFs are split by page; Word and Markdown files by heading (or by paragraph when there are none); plain text by paragraph. Every chunk keeps its location, so citations read "p. 6" or "§ Methods" rather than "chunk 14".
2. **Embeddings.** Each chunk is embedded with `gemini-embedding-2` (768 dimensions), using Gemini's separate document and query task prefixes.
3. **Ranking.** A question is embedded and compared by cosine similarity against the visitor's chunks plus the sample. Chunks from the file currently selected get a small boost (+0.12), so a fresh upload wins close ties without hiding better matches in other files.
4. **Grounded answers.** The top 6 chunks go to the model as numbered sources. The prompt requires a `[n]` citation on every claim and an explicit "not enough information" answer when the sources don't cover the question. Citation numbers that don't match a real source are dropped, so a document can't fake a citation.

## Retrieval quality

Measured on the sample report: 28 hand-written questions, each labelled with the page(s) that answer it, scored on whether retrieval surfaces the right page.

| Metric | Value |
| --- | --- |
| hit@1 (right page ranked first) | 0.893 |
| hit@5 (right page in the top 5) | 1.000 |
| MRR | 0.946 |

**One miss:** *"Which statute contained the first legal definition of AI in federal law?"* ranked page 10 above the correct page 11 (it was still second).

Caveat: this is one document and 28 questions, so hit@5 at 1.0 says little on its own. The method and the three worst misses are in [`eval/results.md`](eval/results.md). Re-run with `npm run eval`.

## Running on free tiers

Hosting, the database and the AI all run on free plans, so the public demo is built to stay inside them:

- **Anonymous sessions.** Each visitor gets a private Supabase anonymous account, with an invisible Cloudflare Turnstile check to keep bots out. Row-level security keeps every visitor's files and chats separate.
- **Caps.** Each visitor gets 10 questions a day and 3 files. The whole demo is capped at 400 questions and 30 uploads a day, below Gemini's free quota. A question that fails is refunded.
- **Precomputed examples.** The three sample questions are answered in advance, so they work even after the daily cap is reached. Each is labelled "precomputed example".
- **Keep-alive.** A daily GitHub Action pings `/api/health`, so the free Supabase project doesn't pause, and deletes anonymous accounts older than 3 days.

## Limits

- No OCR: scanned PDFs with no text layer can't be read.
- Up to 3 files, each at most 5 MB and about 25 pages (80 chunks). This keeps one upload under Gemini's free per-minute limits.
- Uploaded text is sent to Google Gemini, so don't upload anything sensitive.
- Vector search runs in the app instead of in a database index. With a few hundred chunks per visitor, this is fast and simpler. At thousands of chunks per user it would move to pgvector.

## Stack

Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS, Supabase (Postgres, Auth, Storage), Gemini API, Cloudflare Turnstile, Vercel.

## Run it locally

You need a Supabase project, a Gemini API key and a Turnstile widget, all on free plans.

1. In the Supabase SQL editor, run `supabase/migrations/001_base.sql`, then `002_demo.sql`. Turn on anonymous sign-ins and Turnstile CAPTCHA under Authentication.
2. Create `.env.local`:

   ```env
   NEXT_PUBLIC_SUPABASE_URL=
   NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=
   SUPABASE_SECRET_KEY=
   GEMINI_API_KEY=
   NEXT_PUBLIC_TURNSTILE_SITE_KEY=
   CRON_SECRET=
   ```

3. Install, seed the sample and start:

   ```bash
   npm install
   node --env-file=.env.local --experimental-strip-types scripts/seed-sample.ts
   npm run dev
   ```

Tests: `npm test`.

---

Sample document: CRS report [R47644](https://www.congress.gov/crs-product/R47644), a US government work in the public domain.
