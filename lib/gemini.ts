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
  const response = await fetch(`${API}/gemini-3.5-flash:generateContent`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey() },
    body: JSON.stringify({ contents: [{ role: "user", parts: [{ text: prompt }] }] }),
    signal: AbortSignal.timeout(60_000),
  });

  if (!response.ok) throw new Error(`Gemini answer failed (${response.status}).`);
  return readAnswer(await response.json());
}
