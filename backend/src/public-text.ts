const prohibitedPhrases = ["死ね", "自殺しろ", "ぶっ殺す", "kill yourself"];

export function publicTextRejected(...parts: string[]): boolean {
  return parts.some(part => {
    const normalized = part.normalize("NFKC").toLowerCase().replace(/[\u200b-\u200d\ufeff]/g, "");
    return prohibitedPhrases.some(phrase => normalized.includes(phrase));
  });
}
