"use client";

import { motion } from "motion/react";
import { collapseRepeats, plainText, splitCitations } from "@/lib/citations";
import { sourceLabel } from "@/lib/retrieval";
import { CitationChip } from "./CitationChip";
import { useMotionPreset } from "./motion";
import type { ChatMessage, OnCite } from "./types";

// Turns "[2]" / "[2, 3]" markers into chips for the matching sources; unknown numbers are dropped.
function renderContent(message: ChatMessage, onCite: OnCite) {
  const sources = message.sources ?? [];
  const multiFile = new Set(sources.map((s) => s.documentId)).size > 1;
  const byN = new Map(sources.map((s) => [s.n, s]));

  const label = (n: number) => sourceLabel(byN.get(n)!, multiFile) || `source ${n}`;
  const parts = collapseRepeats(splitCitations(plainText(message.content), new Set(byN.keys())), label);

  return parts.map((part, i) => {
    if ("text" in part) return part.text;
    const source = byN.get(part.n)!;
    return (
      <CitationChip key={i} label={label(part.n)} onClick={(event) => onCite(source, event.currentTarget)} />
    );
  });
}

export function Message({ message, onCite }: { message: ChatMessage; onCite: OnCite }) {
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
      {message.precomputed ? <p className="mt-2 text-xs text-ink-soft">precomputed example</p> : null}
    </motion.li>
  );
}
