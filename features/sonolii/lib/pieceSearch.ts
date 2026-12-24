function normalize(value: string) {
  return value.normalize('NFKC').toLowerCase().trim();
}

// Keep the original piece objects so their catalog and user IDs survive selection.
export function groupPieces<T extends { composer: string; title: string }>(pieces: T[], query: string) {
  const terms = normalize(query).split(/\s+/).filter(Boolean);
  const groups = new Map<string, T[]>();
  for (const piece of pieces) {
    if (terms.length) {
      const text = normalize(piece.composer + ' ' + piece.title);
      if (!terms.every(term => text.includes(term))) continue;
    }
    const group = groups.get(piece.composer);
    if (group) group.push(piece);
    else groups.set(piece.composer, [piece]);
  }
  return Array.from(groups);
}
