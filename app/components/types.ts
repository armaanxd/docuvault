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

export const KIND_TAG: Record<DocKind, { label: string; dot: string }> = {
  pdf: { label: "PDF", dot: "bg-tag-pdf" },
  docx: { label: "DOCX", dot: "bg-tag-docx" },
  md: { label: "MD", dot: "bg-tag-text" },
  txt: { label: "TXT", dot: "bg-tag-text" },
};
