"use client";

import { useEffect, useState } from "react";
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
import type { ChatMessage, FileItem } from "./components/types";

const MAX_FILES = 3;

async function getDocuments(): Promise<FileItem[]> {
  const response = await fetch("/api/documents");
  const data = await response.json();
  return (data.documents ?? []).map((d: { id: string; fileName: string; kind: DocKind }) => ({
    id: d.id,
    fileName: d.fileName,
    kind: d.kind,
    isSample: false,
  }));
}

export default function Home() {
  const [files, setFiles] = useState<FileItem[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [chatId, setChatId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [uploading, setUploading] = useState(false);
  const [asking, setAsking] = useState(false);
  const [notice, setNotice] = useState("");
  const [cited, setCited] = useState<Source | null>(null);
  const [citeTrigger, setCiteTrigger] = useState<HTMLElement | null>(null);
  const isPhone = useIsPhone();
  // The phone sheet is modal: keep focus out of the page behind it.
  const behindSheet = cited !== null && isPhone;

  useEffect(() => {
    void getDocuments().then((next) => {
      setFiles(next);
      setActiveId((current) => current ?? next[0]?.id ?? null);
    });
  }, []);

  async function handleUpload(file: File) {
    setUploading(true);
    setNotice("");
    const formData = new FormData();
    formData.append("file", file);
    const response = await fetch("/api/documents/upload", { method: "POST", body: formData });
    const data = await response.json();

    if (!response.ok) {
      setNotice(data.error ?? "Upload failed.");
      setUploading(false);
      return;
    }

    setActiveId(data.document.id);
    setNotice(`Indexed ${data.document.fileName} into ${data.document.chunks} chunks.`);
    setFiles(await getDocuments());
    setUploading(false);
  }

  // shortcut: still reads the reply as JSON, but /api/chat now streams; Task 8 replaces this with the streaming client.
  async function handleAsk(question: string) {
    setAsking(true);
    setNotice("");
    setMessages((current) => [...current, { id: nanoid(), role: "user", content: question }]);

    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question, chatId, activeDocumentId: activeId }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error);
      setChatId(data.chatId);
      setMessages((current) => [
        ...current,
        { id: nanoid(), role: "assistant", content: data.answer, sources: data.sources ?? [] },
      ]);
    } catch (error) {
      setNotice(error instanceof Error && error.message ? error.message : "Could not answer question.");
    } finally {
      setAsking(false);
    }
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
          <FileRow
            files={files}
            activeId={activeId}
            onSelect={setActiveId}
            onUpload={(file) => void handleUpload(file)}
            canUpload={!uploading && files.length < MAX_FILES}
          />
        </header>

        <main inert={behindSheet} className="mx-auto flex w-full max-w-[720px] flex-1 flex-col gap-5 px-4 pt-8">
          <div role="status">
            {uploading || notice ? (
              <p className="rounded-2xl bg-white/78 px-4 py-3 text-sm shadow-warm">{uploading ? "Indexing your file…" : notice}</p>
            ) : null}
          </div>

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
              onCite={(source, trigger) => {
                setCited(source);
                setCiteTrigger(trigger ?? null);
              }}
            />
          )}
          <SuggestedQuestions questions={[]} onPick={() => {}} />

          <div className="sticky bottom-0 mt-auto pt-2 pb-4">
            <AskBar disabled={asking} onAsk={(q) => void handleAsk(q)} />
          </div>
        </main>

        <Viewer
          open={cited !== null}
          title={cited ? [cited.documentFileName, sourceLabel(cited, false)].filter(Boolean).join(" · ") : ""}
          kind={cited?.kind ?? "pdf"}
          text={cited?.preview ?? ""}
          highlight={null}
          returnFocusTo={citeTrigger}
        onClose={() => setCited(null)}
        />
      </div>
    </MotionConfig>
  );
}
