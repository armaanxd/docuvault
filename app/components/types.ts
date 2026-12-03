import type { DocKind } from "@/lib/extract";
import type { Source } from "@/lib/retrieval";

export type FileItem = { id: string; fileName: string; kind: DocKind; isSample: boolean };

export type ChatMessage = {
  id: string;
  role: "user" | "assistant";
  content: string;
  sources?: Source[];
  precomputed?: boolean;
  streaming?: boolean;
};

// trigger: the clicked chip, so the viewer can return focus to it (Safari/Firefox don't focus buttons on click).
export type OnCite = (source: Source, trigger?: HTMLElement) => void;

export const KIND_TAG: Record<DocKind, { label: string; dot: string }> = {
  pdf: { label: "PDF", dot: "bg-tag-pdf" },
  docx: { label: "DOCX", dot: "bg-tag-docx" },
  md: { label: "MD", dot: "bg-tag-text" },
  txt: { label: "TXT", dot: "bg-tag-text" },
};
