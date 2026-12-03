import mammoth from "mammoth";
import pdfParse from "pdf-parse/lib/pdf-parse.js";
import { isPdf } from "./file.ts";

export type DocKind = "pdf" | "docx" | "md" | "txt";
export type Unit = { text: string; page: number | null; section: string | null };
export type Extracted = { kind: DocKind; text: string; units: Unit[] };

export function detectKind(buffer: Buffer, fileName: string): DocKind {
  const ext = fileName.toLowerCase().split(".").pop();
  if (ext === "pdf" && isPdf(buffer)) return "pdf";
  if (ext === "docx" && buffer.subarray(0, 4).equals(Buffer.from([0x50, 0x4b, 3, 4]))) return "docx";
  if ((ext === "md" || ext === "txt") && !buffer.includes(0)) {
    try {
      new TextDecoder("utf-8", { fatal: true }).decode(buffer);
      return ext;
    } catch {}
  }
  throw new Error("Unsupported or mismatched file type.");
}

const paragraphs = (text: string): Unit[] =>
  text
    .split(/\n\s*\n/)
    .filter((p) => p.trim())
    .map((p, i) => ({ text: p.trim(), page: null, section: `¶ ${i + 1}` }));

function markdownUnits(raw: string): Unit[] {
  const text = raw.replace(/\r\n?/g, "\n");
  if (!/^#{1,6} /m.test(text)) return paragraphs(text);
  const units: Unit[] = [];
  let section: string | null = null;
  let lines: string[] = [];
  const flush = () => {
    const body = lines.join("\n").trim();
    if (body) units.push({ text: body, page: null, section });
  };
  for (const line of text.split("\n")) {
    const m = /^#{1,6} +(.*)$/.exec(line);
    if (m) {
      flush();
      section = m[1].trim();
      lines = [line];
    } else lines.push(line);
  }
  flush();
  return units;
}

const decode = (s: string) =>
  s.replace(/&quot;/g, '"').replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");

async function docxToMarkdown(buffer: Buffer): Promise<string> {
  const { value } = await mammoth.convertToHtml({ buffer });
  return decode(
    value
      .replace(/<h([1-6])[^>]*>/g, (_, n) => `\n\n${"#".repeat(Number(n))} `)
      .replace(/<\/(h[1-6]|p|li)>/g, "\n\n")
      .replace(/<[^>]+>/g, ""),
  );
}

type PdfItem = { str: string; transform: number[]; width: number; hasEOL?: boolean };

// pdf.js splits words into several items ("resear" + "ch"): only add a space where the layout has a gap.
// Line changes become a space, not "\n", so the viewer reflows text instead of showing the PDF's hard wraps.
export function joinPdfItems(items: PdfItem[]): string {
  let text = "";
  let prev: PdfItem | null = null;
  for (const item of items) {
    if (prev) {
      const size = Math.hypot(item.transform[2], item.transform[3]) || 1;
      const sameLine = !prev.hasEOL && Math.abs(item.transform[5] - prev.transform[5]) < size * 0.5;
      const gap = item.transform[4] - (prev.transform[4] + prev.width);
      if (!sameLine || gap > size * 0.15) text += " ";
    }
    text += item.str;
    prev = item;
  }
  return text;
}

async function pdfUnits(buffer: Buffer): Promise<Unit[]> {
  const pages: string[] = [];
  // pdf.js misreads xref offsets from a pooled Buffer; hand it a plain copy.
  await pdfParse(new Uint8Array(buffer) as unknown as Buffer, {
    // pdf-parse calls this once per page, in order.
    pagerender: async (page: { getTextContent(): Promise<{ items: PdfItem[] }> }) => {
      const text = joinPdfItems((await page.getTextContent()).items);
      pages.push(text);
      return text;
    },
  });
  return pages.map((text, i) => ({ text, page: i + 1, section: null }));
}

export async function extractDocument(buffer: Buffer, fileName: string): Promise<Extracted> {
  const kind = detectKind(buffer, fileName);
  const units =
    kind === "pdf"
      ? await pdfUnits(buffer)
      : kind === "docx"
        ? markdownUnits(await docxToMarkdown(buffer))
        : kind === "md"
          ? markdownUnits(buffer.toString("utf-8"))
          : paragraphs(buffer.toString("utf-8").replace(/\r\n?/g, "\n"));
  if (units.every((u) => !u.text.trim())) throw new Error("No readable text found in this file.");
  return { kind, text: units.map((u) => u.text).join("\n\n"), units };
}
