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

// Defensive cleanup if the model still writes Markdown: drop bold/emphasis markers, "* " / "- " bullets become "• ".
export function plainText(text: string): string {
  return text
    .replace(/\*\*/g, "")
    .replace(/(^|\W)__(\S(?:.*?\S)?)__(?=\W|$)/g, "$1$2")
    .replace(/^([ \t]*)[*-][ \t]+/gm, "$1• ");
}

// Citations that would render the same label back to back (only whitespace between) collapse into the first.
export function collapseRepeats(parts: CitationPart[], labelOf: (n: number) => string): CitationPart[] {
  const out: CitationPart[] = [];
  let last: string | null = null;
  let gap: CitationPart[] = [];
  for (const part of parts) {
    if ("text" in part) {
      if (last !== null && !part.text.trim()) {
        gap.push(part);
        continue;
      }
      out.push(...gap, part);
      gap = [];
      last = null;
      continue;
    }
    const label = labelOf(part.n);
    if (label === last) {
      gap = [];
      continue;
    }
    out.push(...gap, part);
    gap = [];
    last = label;
  }
  out.push(...gap);
  return out;
}
