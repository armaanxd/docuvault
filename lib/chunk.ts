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
