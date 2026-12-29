const DIGIT_KEY_RE = /^\d+$/;

export function extractDraftTileIndices(
  drafts: Readonly<Record<number, string>> | undefined,
  maxExclusive: number = Number.MAX_SAFE_INTEGER,
): number[] {
  if (!drafts) return [];
  const indices: number[] = [];
  for (const key of Object.keys(drafts)) {
    if (!DIGIT_KEY_RE.test(key)) continue;
    const idx = Number(key);
    if (Number.isInteger(idx) && idx >= 0 && idx < maxExclusive) {
      indices.push(idx);
    }
  }
  return indices.sort((a, b) => a - b);
}
