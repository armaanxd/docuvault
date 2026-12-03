export type TextChunk = {
    content: string;
    index: number;
  };

  export function chunkText(text: string, chunkSize = 1200, overlap = 200): TextChunk[] {
    const normalized = text
      .replace(/\r/g, "\n")
      .replace(/[ \t]+/g, " ")
      .replace(/\n{3,}/g, "\n\n")
      .trim();

    if (!normalized) {
      return [];
    }

    const chunks: TextChunk[] = [];
    let start = 0;
    let index = 0;

    while (start < normalized.length) {
      const end = Math.min(start + chunkSize, normalized.length);
      const content = normalized.slice(start, end).trim();

      if (content.length > 0) {
        chunks.push({
          content,
          index,
        });
        index += 1;
      }

      if (end === normalized.length) {
        break;
      }

      start = Math.max(0, end - overlap);
    }

    return chunks;
  }

  
export type Chunk = {
  content: string;
  index: number;
  page: number | null;
  section: string | null;
  start: number;
  end: number;
};

// Offsets index into units.map(u => u.text).join("\n\n"); chunks never cross units.
export function chunkUnits(
  units: { text: string; page: number | null; section: string | null }[],
  chunkSize = 1200,
  overlap = 200,
): Chunk[] {
  if (chunkSize <= 0 || overlap >= chunkSize) throw new RangeError("chunkSize must be positive and greater than overlap.");
  const chunks: Chunk[] = [];
  let base = 0;
  for (const unit of units) {
    const { text } = unit;
    let from = 0;
    while (text.trim() && from < text.length) {
      const to = Math.min(from + chunkSize, text.length);
      const raw = text.slice(from, to);
      const lead = raw.length - raw.trimStart().length;
      const content = raw.trim();
      if (content) {
        const start = base + from + lead;
        chunks.push({ content, index: chunks.length, page: unit.page, section: unit.section, start, end: start + content.length });
      }
      if (to === text.length) break;
      from = to - overlap;
    }
    base += text.length + 2;
  }
  return chunks;
}
