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

  