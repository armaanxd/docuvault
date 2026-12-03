"use client";

import { motion } from "motion/react";
import { useMotionPreset } from "./motion";
import { KIND_TAG, type FileItem } from "./types";

export function FilePill({
  file,
  active,
  index,
  onSelect,
}: {
  file: FileItem;
  active: boolean;
  index: number;
  onSelect: (id: string) => void;
}) {
  const variants = useMotionPreset("pop");
  const tag = KIND_TAG[file.kind];

  return (
    <motion.button
      type="button"
      variants={variants}
      custom={index}
      initial="hidden"
      animate="show"
      exit="hidden"
      aria-pressed={active}
      onClick={() => onSelect(file.id)}
      title={file.fileName}
      className={`flex max-w-56 items-center gap-2 rounded-full bg-white px-3 py-1.5 text-sm shadow-warm transition-shadow hover:shadow-chip ${
        active ? "font-bold ring-2 ring-rose" : "font-medium"
      }`}
    >
      <span className="flex items-center gap-1 rounded-full bg-cream px-1.5 py-0.5 text-[10px] font-extrabold tracking-wide text-ink">
        <span aria-hidden className={`size-2 rounded-full ${tag.dot}`} />
        {tag.label}
      </span>
      <span className="truncate">{file.fileName}</span>
      {file.isSample ? <span className="text-xs text-ink-soft">sample</span> : null}
    </motion.button>
  );
}
