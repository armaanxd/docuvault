export type CitationPart = { text: string } | { n: number };

// "[2]" and "[2, 3]" become one part per number; numbers outside validNs are dropped.
export function splitCitations(text: string, validNs?: Set<number>): CitationPart[] {
  const parts: CitationPart[] = [];
  let last = 0;
  for (const match of text.matchAll(/\[(\d+(?:\s*,\s*\d+)*)\]/g)) {
    if (match.index > last) parts.push({ text: text.slice(last, match.index) });
    for (const n of match[1].split(",").map(Number)) {
      if (!validNs || validNs.has(n)) parts.push({ n });
    }
    last = match.index + match[0].length;
  }
  if (last < text.length) parts.push({ text: text.slice(last) });
  return parts;
}
