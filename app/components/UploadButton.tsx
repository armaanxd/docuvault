"use client";

import { useRef } from "react";
import { Plus } from "lucide-react";

export function UploadButton({ onUpload, disabled }: { onUpload: (file: File) => void; disabled: boolean }) {
  const input = useRef<HTMLInputElement>(null);

  return (
    <>
      <button
        type="button"
        disabled={disabled}
        onClick={() => input.current?.click()}
        className="flex items-center gap-1.5 rounded-full bg-white/80 px-3 py-1.5 text-sm font-semibold shadow-warm transition-shadow hover:shadow-chip disabled:cursor-not-allowed disabled:opacity-60"
      >
        <Plus size={16} aria-hidden />
        Add file
      </button>
      <input
        ref={input}
        type="file"
        tabIndex={-1}
        aria-hidden
        className="sr-only"
        accept=".pdf,.docx,.md,.txt,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/markdown,text/plain"
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = "";
          if (file) onUpload(file);
        }}
      />
    </>
  );
}
