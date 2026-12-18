/** Character and word counts, same rule as V1's updateCounts. */
export function countStats(text) {
  const t = text.trim();
  return { chars: text.length, words: t ? t.split(/\s+/).length : 0 };
}
