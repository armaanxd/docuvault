export function hitAtK(rankedPages: number[], gold: number[], k: number): 0 | 1 {
  return rankedPages.slice(0, k).some((p) => gold.includes(p)) ? 1 : 0;
}

// 1 / rank of the first gold page; 0 if none is ranked.
export function reciprocalRank(rankedPages: number[], gold: number[]): number {
  const i = rankedPages.findIndex((p) => gold.includes(p));
  return i < 0 ? 0 : 1 / (i + 1);
}
