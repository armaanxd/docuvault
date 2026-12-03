"use client";

  import { FormEvent, useEffect, useMemo, useState } from "react";
  import {
    Archive,
    Bot,
    CheckCircle2,
    Clock3,
    FileText,
    Loader2,
    Lock,
    LogOut,
    MessageSquare,
    Plus,
    Search,
    Send,
    Sparkles,
    UploadCloud,
  } from "lucide-react";
  import { useRouter } from "next/navigation";
  import { createClient } from "@/lib/supabase/client";

  type DocumentItem = {
    id: string;
    fileName: string;
    createdAt: string;
  };

  type SourceItem = {
    label: string;
    documentId: string;
    documentFileName: string;
    chunkIndex: number;
    preview: string;
    score: number;
    rawScore: number;
    isActiveDocument: boolean;
  };

  type ChatMessage = {
    role: "user" | "assistant";
    content: string;
    sources?: SourceItem[];
  };

  export default function Home() {
    const router = useRouter();
    const [documents, setDocuments] = useState<DocumentItem[]>([]);
    const [activeDocumentId, setActiveDocumentId] = useState<string | null>(null);
    const [chatId, setChatId] = useState<string | null>(null);
    const [messages, setMessages] = useState<ChatMessage[]>([]);
    const [file, setFile] = useState<File | null>(null);
    const [question, setQuestion] = useState("");
    const [uploading, setUploading] = useState(false);
    const [asking, setAsking] = useState(false);
    const [notice, setNotice] = useState("");

    const activeDocument = useMemo(
      () => documents.find((document) => document.id === activeDocumentId) ?? null,
      [documents, activeDocumentId]
    );

    async function getDocuments(): Promise<DocumentItem[]> {
      const response = await fetch("/api/documents");
      const data = await response.json();
      return data.documents ?? [];
    }

    useEffect(() => {
      void getDocuments().then((nextDocuments) => {
        setDocuments(nextDocuments);
        setActiveDocumentId((current) => current ?? nextDocuments[0]?.id ?? null);
      });
    }, []);

    async function handleUpload(event: FormEvent<HTMLFormElement>) {
      event.preventDefault();

      if (!file) {
        setNotice("Choose a PDF first.");
        return;
      }

      setUploading(true);
      setNotice("");

      const formData = new FormData();
      formData.append("file", file);

      const response = await fetch("/api/documents/upload", {
        method: "POST",
        body: formData,
      });

      const data = await response.json();

      if (!response.ok) {
        setNotice(data.error ?? "Upload failed.");
        setUploading(false);
        return;
      }

      setFile(null);
      setActiveDocumentId(data.document.id);
      setNotice(`Indexed ${data.document.fileName} into ${data.document.chunks} chunks.`);
      setDocuments(await getDocuments());
      setUploading(false);
    }

    async function handleAsk(event: FormEvent<HTMLFormElement>) {
      event.preventDefault();

      const trimmedQuestion = question.trim();

      if (!trimmedQuestion) {
        setNotice("Ask a question first.");
        return;
      }

      setAsking(true);
      setNotice("");
      setQuestion("");

      setMessages((current) => [
        ...current,
        {
          role: "user",
          content: trimmedQuestion,
        },
      ]);

      const response = await fetch("/api/chat", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          question: trimmedQuestion,
          chatId,
          activeDocumentId,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        setNotice(data.error ?? "Could not answer question.");
        setAsking(false);
        return;
      }

      setChatId(data.chatId);
      setMessages((current) => [
        ...current,
        {
          role: "assistant",
          content: data.answer,
          sources: data.sources ?? [],
        },
      ]);
      setAsking(false);
    }

    function startNewChat() {
      setChatId(null);
      setMessages([]);
      setNotice("");
    }

    async function signOut() {
      await createClient().auth.signOut();
      router.replace("/login");
      router.refresh();
    }

    return (
      <main className="relative min-h-screen overflow-hidden bg-[#060817] text-slate-100">
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top_left,rgba(124,58,237,0.28),transparent_34%),radial-
        gradient(circle_at_80%_10%,rgba(59,130,246,0.22),transparent_28%),linear-gradient(135deg,rgba(15,23,42,0.96),rgba(17,24,39,0.96))]" />
        <div className="pointer-events-none absolute inset-0 opacity-30 [background-image:linear-gradient(rgba(255,255,255,0.04)_1px,transparent_1px),linear-
        gradient(90deg,rgba(255,255,255,0.04)_1px,transparent_1px)] [background-size:44px_44px]" />

        <section className="relative mx-auto flex min-h-screen w-full max-w-7xl flex-col gap-7 px-5 py-6 lg:px-8">
          <header className="flex flex-col gap-6 rounded-xl border border-white/10 bg-white/[0.045] p-6 shadow-2xl shadow-violet-950/20 backdrop-blur md:flex-row md:items-center md:justify-between">
            <div className="flex items-start gap-4">
              <div className="flex size-14 shrink-0 items-center justify-center rounded-xl border border-violet-300/20 bg-violet-500/15 text-violet-200 shadow-lg shadow-violet-950/30">
                <Archive size={30} />
              </div>
              <div>
                <div className="mb-2 flex flex-wrap items-center gap-2">
                  <span className="rounded-full border border-violet-300/20 bg-violet-400/10 px-3 py-1 text-xs font-medium uppercase tracking-[0.22em] text-violet-200">
                    Limited Demo Workspace
                  </span>
                  <span className="rounded-full border border-emerald-300/20 bg-emerald-400/10 px-3 py-1 text-xs font-medium text-emerald-200">
                    Per-user access
                  </span>
                  <button
                    type="button"
                    onClick={signOut}
                    className="flex items-center gap-1 rounded-full border border-white/10 px-3 py-1 text-xs text-slate-300 hover:bg-white/[0.06]"
                  >
                    <LogOut size={13} />
                    Sign out
                  </button>
                </div>
                <h1 className="text-4xl font-semibold tracking-tight md:text-5xl">
                  DocuVault
                </h1>
                <p className="mt-3 max-w-2xl text-base leading-7 text-slate-300 md:text-lg">
                  Source-backed AI search for your PDFs, powered by Gemini.
                  Upload documents, ask precise questions, and inspect the evidence.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3 md:min-w-[360px]">
              <div className="rounded-lg border border-white/10 bg-black/20 p-4">
                <p className="text-2xl font-semibold">{documents.length}</p>
                <p className="mt-1 text-xs text-slate-400">Documents</p>
              </div>
              <div className="rounded-lg border border-white/10 bg-black/20 p-4">
                <p className="text-2xl font-semibold">Free</p>
                <p className="mt-1 text-xs text-slate-400">Gemini tier</p>
              </div>
              <div className="rounded-lg border border-white/10 bg-black/20 p-4">
                <p className="text-2xl font-semibold">RAG</p>
                <p className="mt-1 text-xs text-slate-400">Search</p>
              </div>
            </div>
          </header>

          <div className="grid flex-1 gap-6 lg:grid-cols-[390px_1fr]">
            <aside className="space-y-5">
              <form
                onSubmit={handleUpload}
                className="rounded-xl border border-white/10 bg-white/[0.045] p-5 shadow-xl shadow-black/20 backdrop-blur"
              >
                <div className="mb-5 flex items-center justify-between">
                  <div className="flex items-center gap-2 text-base font-semibold text-violet-100">
                    <UploadCloud size={20} />
                    Upload & Index
                  </div>
                  <Lock size={18} className="text-emerald-300" />
                </div>

                <label className="flex min-h-[150px] cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-violet-300/30 bg-black/20 px-4 text-center transition
                hover:border-violet-300/60 hover:bg-violet-400/10">
                  <UploadCloud className="mb-3 text-violet-200" size={34} />
                  <span className="text-sm font-medium text-slate-200">
                    {file ? file.name : "Drop in a PDF or choose a file"}
                  </span>
                  <span className="mt-2 text-xs text-slate-500">
                    One text-based PDF, up to 5 MB. Avoid sensitive documents.
                  </span>
                  <input
                    type="file"
                    accept="application/pdf"
                    onChange={(event) => setFile(event.target.files?.[0] ?? null)}
                    className="hidden"
                  />
                </label>

                <button
                  type="submit"
                  disabled={uploading}
                  className="mt-4 flex h-12 w-full items-center justify-center gap-2 rounded-lg bg-violet-500 text-sm font-semibold text-white shadow-lg shadow-violet-950/30 transition hover:-translate-y-0.5
                  hover:bg-violet-400 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {uploading ? <Loader2 className="animate-spin" size={19} /> : <Sparkles size={19} />}
                  {uploading ? "Indexing document..." : "Add to DocuVault"}
                </button>
              </form>

              <section className="rounded-xl border border-white/10 bg-white/[0.045] p-5 shadow-xl shadow-black/20 backdrop-blur">
                <div className="mb-4 flex items-center justify-between">
                  <h2 className="flex items-center gap-2 text-base font-semibold text-violet-100">
                    <FileText size={19} />
                    Indexed Library
                  </h2>
                  <span className="text-xs text-slate-500">
                    {documents.length} total
                  </span>
                </div>

                {documents.length === 0 ? (
                  <div className="rounded-lg border border-white/10 bg-black/20 p-4 text-sm leading-6 text-slate-400">
                    Your PDFs will appear here. The newest upload becomes the active
                    document automatically.
                  </div>
                ) : (
                  <div className="space-y-3">
                    {documents.map((document) => {
                      const active = document.id === activeDocumentId;

                      return (
                        <button
                          key={document.id}
                          type="button"
                          onClick={() => setActiveDocumentId(document.id)}
                          className={`w-full rounded-lg border p-4 text-left transition ${
                            active
                              ? "border-violet-300/60 bg-violet-400/15 shadow-lg shadow-violet-950/20"
                              : "border-white/10 bg-black/20 hover:border-violet-300/30 hover:bg-white/[0.06]"
                          }`}
                        >
                          <div className="flex items-start justify-between gap-3">
                            <p className="line-clamp-2 text-sm font-semibold text-slate-100">
                              {document.fileName}
                            </p>
                            {active ? (
                              <CheckCircle2 className="shrink-0 text-violet-200" size={18} />
                            ) : null}
                          </div>
                          <p className="mt-2 flex items-center gap-1 text-xs text-slate-500">
                            <Clock3 size={13} />
                            {new Date(document.createdAt).toLocaleString()}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                )}
              </section>
            </aside>

            <section className="flex min-h-[680px] flex-col rounded-xl border border-white/10 bg-white/[0.045] shadow-2xl shadow-black/20 backdrop-blur">
              <div className="flex flex-col gap-4 border-b border-white/10 p-5 md:flex-row md:items-center md:justify-between">
                <div>
                  <h2 className="flex items-center gap-2 text-lg font-semibold text-violet-100">
                    <Bot size={21} />
                    Ask DocuVault
                  </h2>
                  <p className="mt-1 text-sm text-slate-400">
                    Active context:{" "}
                    <span className="text-slate-200">
                      {activeDocument ? activeDocument.fileName : "No document selected"}
                    </span>
                  </p>
                </div>

                <button
                  type="button"
                  onClick={startNewChat}
                  className="flex h-10 items-center justify-center gap-2 rounded-lg border border-white/10 bg-black/20 px-4 text-sm font-medium text-slate-200 transition hover:border-violet-300/40 hover:bg-
                  violet-400/10"
                >
                  <Plus size={17} />
                  New Chat
                </button>
              </div>

              <div className="flex-1 space-y-5 overflow-y-auto p-5">
                {notice ? (
                  <div className="rounded-lg border border-blue-300/20 bg-blue-400/10 p-4 text-sm text-blue-100">
                    {notice}
                  </div>
                ) : null}

                {messages.length === 0 ? (
                  <div className="flex min-h-[460px] flex-col items-center justify-center rounded-xl border border-dashed border-white/10 bg-black/10 px-6 text-center">
                    <div className="mb-5 flex size-16 items-center justify-center rounded-2xl border border-violet-300/20 bg-violet-400/10 text-violet-200">
                      <Search size={32} />
                    </div>
                    <h3 className="text-2xl font-semibold text-slate-100">
                      Search your private knowledge base
                    </h3>
                    <p className="mt-3 max-w-xl text-base leading-7 text-slate-400">
                      Upload a PDF, keep it selected as the active document, and ask
                      questions with source-backed answers.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-5">
                    {messages.map((message, index) => (
                      <div
                        key={`${message.role}-${index}`}
                        className={`rounded-xl border p-5 ${
                          message.role === "user"
                            ? "ml-auto max-w-3xl border-violet-300/20 bg-violet-400/10"
                            : "mr-auto max-w-4xl border-white/10 bg-black/20"
                        }`}
                      >
                        <div className="mb-3 flex items-center gap-2 text-sm font-semibold text-slate-300">
                          {message.role === "user" ? (
                            <MessageSquare size={17} />
                          ) : (
                            <Bot size={17} />
                          )}
                          {message.role === "user" ? "You" : "DocuVault"}
                        </div>
                        <p className="whitespace-pre-wrap text-base leading-8 text-slate-100">
                          {message.content}
                        </p>

                        {message.sources && message.sources.length > 0 ? (
                          <div className="mt-5 space-y-3">
                            <h4 className="text-sm font-semibold text-violet-100">
                              Evidence Sources
                            </h4>
                            {message.sources.map((source) => (
                              <div
                                key={`${source.documentId}-${source.chunkIndex}-${source.label}`}
                                className="rounded-lg border border-white/10 bg-black/25 p-4"
                              >
                                <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                                  <p className="text-sm font-semibold text-violet-100">
                                    {source.label} · {source.documentFileName}
                                  </p>
                                  <span
                                    className={`rounded-full px-2.5 py-1 text-xs ${
                                      source.isActiveDocument
                                        ? "bg-violet-400/15 text-violet-100"
                                        : "bg-slate-400/10 text-slate-300"
                                    }`}
                                  >
                                    {source.isActiveDocument ? "Active document" : "Library match"}
                                  </span>
                                </div>
                                <p className="text-sm leading-6 text-slate-400">
                                  {source.preview}...
                                </p>
                              </div>
                            ))}
                          </div>
                        ) : null}
                      </div>
                    ))}

                    {asking ? (
                      <div className="mr-auto max-w-3xl rounded-xl border border-white/10 bg-black/20 p-5">
                        <div className="flex items-center gap-3 text-sm text-slate-300">
                          <Loader2 className="animate-spin text-violet-200" size={19} />
                          Reading indexed evidence with Gemini...
                        </div>
                      </div>
                    ) : null}
                  </div>
                )}
              </div>

              <form
                onSubmit={handleAsk}
                className="border-t border-white/10 p-5"
              >
                <div className="flex gap-3">
                  <input
                    value={question}
                    onChange={(event) => setQuestion(event.target.value)}
                    placeholder="Ask a question from your selected PDF..."
                    className="h-13 min-h-13 flex-1 rounded-lg border border-white/10 bg-black/30 px-4 text-base text-slate-100 outline-none transition placeholder:text-slate-500 focus:border-violet-300/70"
                  />
                  <button
                    type="submit"
                    disabled={asking}
                    className="flex h-13 min-w-[120px] items-center justify-center gap-2 rounded-lg bg-violet-500 px-5 text-sm font-semibold text-white shadow-lg shadow-violet-950/30 transition
                    hover:-translate-y-0.5 hover:bg-violet-400 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {asking ? <Loader2 className="animate-spin" size={19} /> : <Send size={19} />}
                    {asking ? "Thinking" : "Ask"}
                  </button>
                </div>
              </form>
            </section>
          </div>
        </section>
      </main>
    );
  }
