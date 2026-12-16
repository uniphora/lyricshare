/**
 * Reject unusable / gibberish lyrics so we fall through to other providers.
 */

const GIBBERISH_OPENERS = [
  "wob gopini den",
  "tefe woxica fero",
  "gogoh vudob wiya",
];

const COMMON_WORDS = new Set([
  "the",
  "a",
  "i",
  "you",
  "me",
  "my",
  "and",
  "to",
  "in",
  "of",
  "it",
  "is",
  "on",
  "for",
  "with",
  "that",
  "this",
  "be",
  "am",
  "are",
  "was",
  "love",
  "we",
  "oh",
  "yeah",
  "la",
  "na",
  "no",
  "yes",
  "don",
  "t",
  "s",
  "m",
  "re",
  "ll",
  "ve",
  "all",
  "so",
  "but",
  "not",
  "your",
  "can",
  "know",
  "just",
  "like",
  "when",
  "what",
  "up",
  "out",
  "if",
  "do",
  "get",
  "got",
  "go",
  "come",
  "baby",
  "girl",
  "boy",
  "time",
  "night",
  "day",
  "heart",
  "feel",
  "want",
  "need",
  "let",
  "make",
  "take",
  "say",
  "said",
  "see",
  "look",
  "back",
  "down",
  "now",
  "never",
  "always",
  "one",
  "way",
  "from",
  "will",
  "would",
  "could",
  "should",
  "have",
  "has",
  "had",
  "been",
  "their",
  "there",
  "here",
  "who",
  "how",
  "why",
  "she",
  "he",
  "her",
  "him",
  "his",
  "our",
  "or",
  "as",
  "at",
  "by",
  "an",
]);

/** Strip LRC timestamps / tags for quality checks. */
function plainSample(text: string): string {
  return text
    .replace(/\[\d+:\d+(?:\.\d+)?\]/g, "")
    .replace(/<[^>]+>/g, "")
    .replace(/\*{3,}[\s\S]*$/, "")
    .trim();
}

export function isGibberishLyrics(text: string | null | undefined): boolean {
  if (!text) return false;
  const sample = plainSample(text);
  if (!sample) return false;

  const lower = sample.toLowerCase();
  if (GIBBERISH_OPENERS.some((opener) => lower.includes(opener))) return true;

  // Non-Latin scripts (CJK, etc.) are almost never gibberish dummy junk.
  if (/[\u3040-\u30ff\u3400-\u9fff\uac00-\ud7af]/.test(sample)) return false;

  const words = lower.match(/[a-z]+/g) ?? [];
  if (words.length < 8) return false;

  const unique = new Set(words);
  const commonHits = words.filter((w) => COMMON_WORDS.has(w)).length;
  const commonRatio = commonHits / words.length;

  // Real English lyrics usually contain function words; invented junk often does not.
  if (commonRatio < 0.04 && unique.size / words.length > 0.7) {
    return true;
  }

  return false;
}

export function lyricsLookValid(
  lyrics?: string | null,
  lines?: { text: string }[] | null,
): boolean {
  const plain =
    lyrics?.trim() ||
    lines
      ?.map((l) => l.text)
      .filter(Boolean)
      .join("\n") ||
    "";
  if (!plain.trim()) return false;
  return !isGibberishLyrics(plain);
}
