interface Candidate {
  id: string;
  data: { date: Date };
}

/**
 * Ranks entries by the terms (tags, skills) they share with `current`. Rare terms weigh more
 * than common ones, so sharing "Payload CMS" beats sharing "TypeScript". Ties go to the
 * closest publication date. Returns fewer than `limit` rather than padding with unrelated
 * entries; only when nothing matches does it fall back to the closest ones by date.
 */
export function getRelated<T extends Candidate>(
  current: T,
  all: T[],
  getTerms: (entry: T) => string[] | undefined,
  limit = 3,
): T[] {
  const frequency = new Map<string, number>();
  for (const entry of all) {
    for (const term of new Set(getTerms(entry))) {
      frequency.set(term, (frequency.get(term) ?? 0) + 1);
    }
  }

  const currentTerms = new Set(getTerms(current));
  const distance = (entry: T) => Math.abs(entry.data.date.valueOf() - current.data.date.valueOf());

  const ranked = all
    .filter((entry) => entry.id !== current.id)
    .map((entry) => ({
      entry,
      score: [...new Set(getTerms(entry))]
        .filter((term) => currentTerms.has(term))
        .reduce((sum, term) => sum + Math.log(all.length / frequency.get(term)!), 0),
    }))
    .sort((a, b) => b.score - a.score || distance(a.entry) - distance(b.entry) || a.entry.id.localeCompare(b.entry.id));

  const matches = ranked.filter(({ score }) => score > 0);
  return (matches.length > 0 ? matches : ranked).slice(0, limit).map(({ entry }) => entry);
}
