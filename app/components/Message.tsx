"use client";

import { motion } from "motion/react";
import { sourceLabel, type Source } from "@/lib/retrieval";
import { CitationChip } from "./CitationChip";
import { useMotionPreset } from "./motion";
import type { ChatMessage } from "./types";

// Turns "[2]" markers into chips for the matching source; unknown numbers stay as text.
function renderContent(message: ChatMessage, onCite: (source: Source) => void) {
  const sources = message.sources ?? [];
  const multiFile = new Set(sources.map((s) => s.documentId)).size > 1;

  return message.content.split(/(\[\d+\])/g).map((part, i) => {
    const n = /^\[(\d+)\]$/.exec(part)?.[1];
    const source = n ? sources.find((s) => s.n === Number(n)) : undefined;
    if (!source) return part;
    return (
      <CitationChip key={i} label={sourceLabel(source, multiFile) || `source ${source.n}`} onClick={() => onCite(source)} />
    );
  });
}

export function Message({ message, onCite }: { message: ChatMessage; onCite: (source: Source) => void }) {
  const variants = useMotionPreset("rise");
  const isUser = message.role === "user";

  return (
    <motion.li
      variants={variants}
      initial="hidden"
      animate="show"
      className={
        isUser
          ? "ml-auto max-w-[85%] rounded-3xl rounded-br-lg bg-white/78 px-4 py-2.5 font-semibold shadow-warm"
          : "mr-auto w-full rounded-3xl rounded-bl-lg bg-white/78 px-5 py-4 shadow-warm"
      }
    >
      <span className="sr-only">{isUser ? "You:" : "DocuVault:"}</span>
      <p className="whitespace-pre-wrap leading-7">
        {renderContent(message, onCite)}
        {message.streaming ? (
          <span aria-hidden className="ml-0.5 inline-block h-4 w-1.5 translate-y-0.5 rounded-full bg-rose motion-safe:animate-pulse" />
        ) : null}
      </p>
      {message.precomputed ? <p className="mt-2 text-xs text-ink-soft">Instant answer, prepared for the sample file</p> : null}
    </motion.li>
  );
}
