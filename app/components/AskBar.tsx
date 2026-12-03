"use client";

import { useState } from "react";
import { Send } from "lucide-react";

export function AskBar({ disabled, onAsk }: { disabled: boolean; onAsk: (question: string) => void }) {
  const [question, setQuestion] = useState("");

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        const trimmed = question.trim();
        if (!trimmed || disabled) return;
        onAsk(trimmed);
        setQuestion("");
      }}
      className="flex items-center gap-2 rounded-full bg-white p-1.5 pl-5 shadow-warm has-[input:focus-visible]:outline-2 has-[input:focus-visible]:outline-offset-2 has-[input:focus-visible]:outline-ink"
    >
      <input
        value={question}
        onChange={(event) => setQuestion(event.target.value)}
        placeholder="Ask across your files…"
        aria-label="Ask a question about your files"
        className="min-w-0 flex-1 bg-transparent py-2 text-base placeholder:text-ink-soft focus-visible:outline-none"
      />
      <button
        type="submit"
        disabled={disabled}
        className="flex items-center gap-1.5 rounded-full bg-accent px-5 py-2 text-[19px] font-bold text-ink shadow-chip disabled:cursor-not-allowed disabled:opacity-60"
      >
        <Send size={18} aria-hidden />
        Ask
      </button>
    </form>
  );
}
