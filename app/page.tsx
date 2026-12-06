"use client";

import { useEffect, useRef, useState } from "react";
import { nanoid } from "nanoid";
import { FileText } from "lucide-react";
import { MotionConfig } from "motion/react";
import { sourceLabel, type Source } from "@/lib/retrieval";
import type { DocKind } from "@/lib/extract";
import { AskBar } from "./components/AskBar";
import { Conversation } from "./components/Conversation";
import { FileRow } from "./components/FileRow";
import { SuggestedQuestions } from "./components/SuggestedQuestions";
import { useIsPhone, Viewer } from "./components/Viewer";
import { ensureSession } from "@/lib/supabase/client";
import type { ChatMessage, FileItem } from "./components/types";

const MAX_FILES = 3;
const LIMIT_COPY = "Today's demo limit is used up. The example questions above still work.";
const AI_DOWN_COPY = "The AI didn't respond. Your question wasn't counted. Try again.";
const REVEAL_MS = 1500;

type SampleQuestion = { id: string; question: string; answer: string; sources: Source[] };
type Sample = { document: FileItem & { url: string }; questions: SampleQuestion[] };
type DocText = { kind: DocKind; fileName: string; text: string };

async function getSample(): Promise<Sample | null> {
  const response = await fetch("/api/sample");
  if (!response.ok) return null;
  const data = await response.json();
  return data.document ? data : null;
}

// Own files only; 401 (no session yet) just means none.
async function getDocuments(): Promise<FileItem[]> {
  const response = await fetch("/api/documents");
  if (!response.ok) return [];
  const data = await response.json();
  return (data.documents ?? []).map((d: { id: string; fileName: string; kind: DocKind }) => ({
    id: d.id,
    fileName: d.fileName,
    kind: d.kind,
    isSample: false,
  }));
}

async function errorMessage(response: Response, fallback: string): Promise<string> {
  const data = await response.json().catch(() => ({}));
  return data.error ?? fallback;
}

export default function Home() {
  const [sample, setSample] = useState<Sample | null>(null);
  const [ownFiles, setOwnFiles] = useState<FileItem[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [chatId, setChatId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [uploading, setUploading] = useState(false);
  const [asking, setAsking] = useState(false);
  const [notice, setNotice] = useState("");
  const [texts, setTexts] = useState<Record<string, DocText>>({});
  const [cited, setCited] = useState<Source | null>(null);
  const [view, setView] = useState<{ text: string; highlight: { start: number; end: number } | null; originalUrl?: string }>({
    text: "",
    highlight: null,
  });
  const [citeTrigger, setCiteTrigger] = useState<HTMLElement | null>(null);
  const citeRequest = useRef(0);
  const isPhone = useIsPhone();
  // The phone sheet is modal: keep focus out of the page behind it.
  const behindSheet = cited !== null && isPhone;
  const files = sample ? [sample.document, ...ownFiles] : ownFiles;

  useEffect(() => {
    void Promise.all([getSample(), getDocuments()]).then(([nextSample, own]) => {
      setSample(nextSample);
      setOwnFiles(own);
      setActiveId((current) => current ?? nextSample?.document.id ?? own[0]?.id ?? null);
    });
  }, []);

  function patchMessage(id: string, patch: (m: ChatMessage) => ChatMessage) {
    setMessages((current) => current.map((m) => (m.id === id ? patch(m) : m)));
  }

  // Precomputed sample answers: no session, no quota. Revealed over ~1.5 s, instantly under reduced motion.
  function handlePick(id: string) {
    const q = sample?.questions.find((item) => item.id === id);
    if (!q) return;
    const answerId = nanoid();
    const instant = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    setMessages((current) => [
      ...current,
      { id: nanoid(), role: "user", content: q.question },
      { id: answerId, role: "assistant", content: instant ? q.answer : "", sources: q.sources, precomputed: true, streaming: !instant },
    ]);
    if (instant) return;

    const started = performance.now();
    const timer = setInterval(() => {
      const progress = Math.min(1, (performance.now() - started) / REVEAL_MS);
      let shown = q.answer.slice(0, Math.round(q.answer.length * progress));
      // Hold back a half-typed "[1" until its "]" arrives.
      const open = shown.lastIndexOf("[");
      if (open > shown.lastIndexOf("]")) shown = shown.slice(0, open);
      patchMessage(answerId, (m) => ({ ...m, content: shown, streaming: progress < 1 }));
      if (progress === 1) clearInterval(timer);
    }, 30);
  }

  async function handleUpload(file: File) {
    setUploading(true);
    setNotice("");
    try {
      await ensureSession();
      const formData = new FormData();
      formData.append("file", file);
      const response = await fetch("/api/documents/upload", { method: "POST", body: formData });
      if (!response.ok) throw new Error(await errorMessage(response, "Upload failed."));
      const data = await response.json();
      setOwnFiles(await getDocuments());
      setActiveId(data.document.id);
      setNotice(`Indexed ${data.document.fileName} into ${data.document.chunks} chunks.`);
    } catch (error) {
      setNotice(error instanceof Error && error.message ? error.message : "Upload failed.");
    } finally {
      setUploading(false);
    }
  }

  async function handleAsk(question: string) {
    setAsking(true);
    setNotice("");
    const answerId = nanoid();
    // Placeholder goes in now so a sample chip clicked mid-request can't land between question and answer.
    setMessages((current) => [
      ...current,
      { id: nanoid(), role: "user", content: question },
      { id: answerId, role: "assistant", content: "", streaming: true },
    ]);

    try {
      await ensureSession();
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question, chatId, activeDocumentId: activeId }),
      });
      if (response.status === 429) throw new Error(LIMIT_COPY);
      if (response.status === 502) throw new Error(AI_DOWN_COPY);
      if (!response.ok || !response.body) throw new Error(await errorMessage(response, "Could not answer question."));

      // Line 1 is the JSON header {chatId, sources}; everything after it is answer text.
      const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
      let head = "";
      let started = false;
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        if (started) {
          patchMessage(answerId, (m) => ({ ...m, content: m.content + value }));
          continue;
        }
        head += value;
        const newline = head.indexOf("\n");
        if (newline < 0) continue;
        const meta = JSON.parse(head.slice(0, newline)) as { chatId: string; sources: Source[] };
        setChatId(meta.chatId);
        started = true;
        patchMessage(answerId, (m) => ({ ...m, content: head.slice(newline + 1), sources: meta.sources }));
      }
    } catch (error) {
      setNotice(error instanceof Error && error.message ? error.message : "Could not answer question.");
    } finally {
      // No empty assistant bubble left behind when the request failed before any text.
      setMessages((current) => current.filter((m) => m.id !== answerId || m.content !== ""));
      patchMessage(answerId, (m) => ({ ...m, streaming: false }));
      setAsking(false);
    }
  }

  async function handleCite(source: Source, trigger?: HTMLElement) {
    const request = ++citeRequest.current;
    let doc: DocText | undefined = texts[source.documentId];
    if (!doc) {
      const response = await fetch(`/api/documents/${source.documentId}/text`);
      if (response.ok) {
        const loaded: DocText = await response.json();
        doc = loaded;
        setTexts((current) => ({ ...current, [source.documentId]: loaded }));
      }
    }

    let originalUrl: string | undefined;
    if (source.kind === "pdf") {
      // Signed URLs expire after 10 minutes, so they are fetched per open rather than cached.
      const base =
        source.documentId === sample?.document.id
          ? sample.document.url
          : await fetch(`/api/documents/${source.documentId}/url`)
              .then((r) => (r.ok ? r.json() : null))
              .then((d: { url?: string } | null) => d?.url);
      if (base) originalUrl = `${base}#page=${source.page ?? 1}`;
    }

    // Without the full text, fall back to the chunk preview, unhighlighted.
    // A newer chip click won while we were fetching: drop this result.
    if (request !== citeRequest.current) return;
    setView(doc ? { text: doc.text, highlight: { start: source.start, end: source.end }, originalUrl } : { text: source.preview, highlight: null, originalUrl });
    setCiteTrigger(trigger ?? null);
    setCited(source);
  }

  return (
    // reducedMotion="user" skips transform animations from the first frame, before useMotionPreset can swap to fades after hydration.
    <MotionConfig reducedMotion="user">
      <div className={`flex min-h-dvh flex-col transition-[padding] motion-reduce:transition-none ${cited ? "md:pr-[440px]" : ""}`}>
        <header inert={behindSheet} className="mx-auto flex w-full max-w-5xl flex-wrap items-center justify-between gap-4 px-4 pt-5 md:px-6">
          <div className="flex items-center gap-2.5">
            <span aria-hidden className="flex size-9 items-center justify-center rounded-2xl bg-accent text-ink shadow-chip">
              <FileText size={20} />
            </span>
            <div>
              <h1 className="text-2xl font-extrabold leading-none tracking-tight text-rose">DocuVault</h1>
              <p className="mt-1 text-xs text-ink-soft">Ask your files. Every answer cites its source.</p>
            </div>
          </div>
          <div className="flex flex-col gap-1.5 md:items-end">
            <FileRow
              files={files}
              activeId={activeId}
              onSelect={setActiveId}
              onUpload={(file) => void handleUpload(file)}
              canUpload={!uploading && ownFiles.length < MAX_FILES}
            />
            <p className="max-w-xs text-xs text-ink-soft md:text-right">
              Demo uses Google Gemini, so don&apos;t upload anything sensitive. Max 3 files, 5 MB and about 25 pages each.
            </p>
          </div>
        </header>

        <main inert={behindSheet} className="mx-auto flex w-full max-w-[720px] flex-1 flex-col gap-5 px-4 pt-8">
          {messages.length === 0 ? (
            <div className="rounded-3xl bg-white/78 px-6 py-8 text-center shadow-warm">
              <h2 className="text-xl font-bold">What do you want to know?</h2>
              <p className="mt-2 text-ink-soft">
                Pick a file above or add your own (PDF, Word, Markdown or text), then ask a question.
              </p>
            </div>
          ) : (
            <Conversation
              messages={messages}
              onCite={(source, trigger) => void handleCite(source, trigger)}
            />
          )}
          <SuggestedQuestions questions={sample?.questions ?? []} onPick={handlePick} />

          {/* Pinned with the AskBar so errors sit where the visitor acted and under the example chips. */}
          <div className="sticky bottom-0 mt-auto pt-2 pb-4">
            <div role="status">
              {uploading || notice ? (
                <p className="mb-2 rounded-2xl bg-white/90 px-4 py-3 text-sm shadow-warm">{uploading ? "Indexing your file…" : notice}</p>
              ) : null}
            </div>
            <AskBar disabled={asking} onAsk={(q) => void handleAsk(q)} />
          </div>
        </main>

        <Viewer
          open={cited !== null}
          title={cited ? [cited.documentFileName, sourceLabel(cited, false)].filter(Boolean).join(" · ") : ""}
          kind={cited?.kind ?? "pdf"}
          text={view.text}
          highlight={view.highlight}
          originalUrl={view.originalUrl}
          returnFocusTo={citeTrigger}
          onClose={() => setCited(null)}
        />
      </div>
    </MotionConfig>
  );
}
