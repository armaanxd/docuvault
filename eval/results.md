# Retrieval eval

- Date: 2026-12-03
- Document: samples/sample.pdf (CRS R47644). Pages are PDF page indexes, 1-based, as extractDocument reports them (printed page numbers are 3 lower).
- Embedding model: gemini-embedding-2 (768 dimensions; documents "title: none | text:", queries "task: question answering | query:")
- Chunking: 1200 characters, 200 overlap
- Chunks: 59
- Questions: 28

| Metric | Value |
| --- | --- |
| hit@1 | 0.893 |
| hit@5 | 1.000 |
| MRR | 0.946 |

Ranked pages are the unique pages of the chunks in cosine-similarity order.

## Three worst misses

1. "Does the European Union's draft law prohibit any AI uses outright?"
   - Gold pages: 13
   - Top-5 ranked pages: 2, 13, 12, 10, 4
   - Reciprocal rank: 0.500
2. "Which statute contained the first legal definition of AI in federal law?"
   - Gold pages: 11
   - Top-5 ranked pages: 10, 11, 2, 4, 12
   - Reciprocal rank: 0.500
3. "What does the report say about AI's effect on employment and the workforce?"
   - Gold pages: 2, 6, 12, 15
   - Top-5 ranked pages: 10, 6, 3, 2, 4
   - Reciprocal rank: 0.500
