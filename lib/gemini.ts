const API = "https://generativelanguage.googleapis.com/v1beta/models";

function apiKey() {
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw new Error("Gemini is not configured.");
  return key;
}

export function readEmbedding(data: unknown): number[] {
  const values = (data as { embedding?: { values?: unknown } })?.embedding?.values;
  if (!Array.isArray(values) || !values.every((value) => typeof value === "number")) {
    throw new Error("Gemini did not return an embedding.");
  }
  return values;
}

export function readBatchEmbeddings(data: unknown, expected: number): number[][] {
  const items = (data as { embeddings?: Array<{ values?: unknown }> })?.embeddings;
  if (
    !Array.isArray(items) ||
    items.length !== expected ||
    !items.every(
      (item) =>
        Array.isArray(item?.values) && item.values.every((value) => typeof value === "number")
    )
  ) {
    throw new Error("Gemini did not return the expected embeddings.");
  }
  return items.map((item) => item.values as number[]);
}

export function readSseText(line: string): string {
  if (!line.startsWith("data:")) return "";
  const data = JSON.parse(line.slice(5));
  const parts = data?.candidates?.[0]?.content?.parts;
  if (!Array.isArray(parts)) return "";
  return parts.map((part: { text?: unknown }) => (typeof part.text === "string" ? part.text : "")).join("");
}

export function readAnswer(data: unknown): string {
  const parts = (data as {
    candidates?: Array<{ content?: { parts?: Array<{ text?: unknown }> } }>;
  })?.candidates?.[0]?.content?.parts;
  const answer = parts
    ?.map((part) => (typeof part.text === "string" ? part.text : ""))
    .join("")
    .trim();

  if (!answer) throw new Error("Gemini did not return an answer.");
  return answer;
}

export async function embedText(
  text: string,
  kind: "document" | "query"
): Promise<number[]> {
  const content = kind === "document"
    ? `title: none | text: ${text}`
    : `task: question answering | query: ${text}`;
  const response = await fetch(`${API}/gemini-embedding-2:embedContent`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey() },
    body: JSON.stringify({
      content: { parts: [{ text: content }] },
      output_dimensionality: 768,
    }),
    signal: AbortSignal.timeout(30_000),
  });

  if (!response.ok) throw new Error(`Gemini embedding failed (${response.status}).`);
  return readEmbedding(await response.json());
}

export async function generateAnswer(prompt: string): Promise<string> {
  const response = await fetch(`${API}/gemini-3.5-flash-lite:generateContent`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey() },
    body: JSON.stringify({ contents: [{ role: "user", parts: [{ text: prompt }] }] }),
    signal: AbortSignal.timeout(60_000),
  });

  if (!response.ok) throw new Error(`Gemini answer failed (${response.status}).`);
  return readAnswer(await response.json());
}

export async function embedTexts(
  texts: string[],
  kind: "document" | "query"
): Promise<number[][]> {
  if (texts.length === 0) return [];
  const response = await fetch(`${API}/gemini-embedding-2:batchEmbedContents`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey() },
    body: JSON.stringify({
      requests: texts.map((text) => ({
        model: "models/gemini-embedding-2",
        content: {
          parts: [{
            text: kind === "document"
              ? `title: none | text: ${text}`
              : `task: question answering | query: ${text}`,
          }],
        },
        output_dimensionality: 768,
      })),
    }),
    signal: AbortSignal.timeout(60_000),
  });

  if (!response.ok) throw new Error(`Gemini embedding failed (${response.status}).`);
  return readBatchEmbeddings(await response.json(), texts.length);
}

export async function* streamAnswer(prompt: string): AsyncGenerator<string> {
  const response = await fetch(`${API}/gemini-3.5-flash-lite:streamGenerateContent?alt=sse`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey() },
    body: JSON.stringify({ contents: [{ role: "user", parts: [{ text: prompt }] }] }),
    signal: AbortSignal.timeout(60_000),
  });

  if (!response.ok || !response.body) {
    await response.body?.cancel().catch(() => {});
    throw new Error(`Gemini answer failed (${response.status}).`);
  }

  const decoder = new TextDecoder();
  const reader = response.body.getReader();
  let buffer = "";
  let yielded = false;
  try {
    for (let r = await reader.read(); !r.done; r = await reader.read()) {
      buffer += decoder.decode(r.value, { stream: true });
      const lines = buffer.split("\n");
      buffer = lines.pop() ?? "";
      for (const line of lines) {
        const text = readSseText(line.trim());
        if (text) {
          yielded = true;
          yield text;
        }
      }
    }
    const text = readSseText((buffer + decoder.decode()).trim());
    if (text) {
      yielded = true;
      yield text;
    }
  } finally {
    await reader.cancel().catch(() => {});
  }
  if (!yielded) throw new Error("Gemini returned no answer.");
}
