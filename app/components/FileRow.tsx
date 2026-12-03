"use client";

import { AnimatePresence } from "motion/react";
import { FilePill } from "./FilePill";
import { UploadButton } from "./UploadButton";
import type { FileItem } from "./types";

export function FileRow({
  files,
  activeId,
  onSelect,
  onUpload,
  canUpload,
}: {
  files: FileItem[];
  activeId: string | null;
  onSelect: (id: string) => void;
  onUpload: (file: File) => void;
  canUpload: boolean;
}) {
  return (
    <nav aria-label="Your files" className="flex flex-wrap items-center gap-2">
      <AnimatePresence initial>
        {files.map((file, i) => (
          <FilePill key={file.id} file={file} index={i} active={file.id === activeId} onSelect={onSelect} />
        ))}
      </AnimatePresence>
      <UploadButton onUpload={onUpload} disabled={!canUpload} />
    </nav>
  );
}
