/** Normalize a track/artist string for fuzzy comparison. */
import {
  DEFAULT_MISMATCH_THRESHOLD,
  getMismatchThreshold,
} from "./thresholds";
import type { LanguagePreference } from "./language";
import { candidateMatchesPreference } from "./language";

export { DEFAULT_MISMATCH_THRESHOLD as MISMATCH_THRESHOLD };
export function normalizeTrackText(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\([^)]*\)|\[[^\]]*\]/g, " ")
    .replace(/\b(feat\.?|ft\.?|featuring|with|vs\.?|&)\b/gi, " ")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function tokenSet(text: string): Set<string> {
  const normalized = normalizeTrackText(text);
  const tokens = normalized.split(" ").filter((t) => t.length > 1);
  return new Set(tokens);
}

function tokenOverlap(a: string, b: string): number {
  const setA = tokenSet(a);
  const setB = tokenSet(b);
  if (!setA.size || !setB.size) return 0;

  let shared = 0;
  for (const token of setA) {
    if (setB.has(token)) shared++;
  }
  return shared / Math.max(setA.size, setB.size);
}

function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;

  const matrix: number[][] = Array.from({ length: a.length + 1 }, (_, i) =>
    Array.from({ length: b.length + 1 }, (_, j) => (i === 0 ? j : j === 0 ? i : 0)),
  );

  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      matrix[i][j] = Math.min(
        matrix[i - 1][j] + 1,
        matrix[i][j - 1] + 1,
        matrix[i - 1][j - 1] + cost,
      );
    }
  }
  return matrix[a.length][b.length];
}

function stringSimilarity(a: string, b: string): number {
  const na = normalizeTrackText(a);
  const nb = normalizeTrackText(b);
  if (!na || !nb) return 0;
  if (na === nb) return 1;
  if (na.includes(nb) || nb.includes(na)) return 0.9;

  const overlap = tokenOverlap(na, nb);
  const maxLen = Math.max(na.length, nb.length);
  const editDist = levenshtein(na, nb);
  const editSim = 1 - editDist / maxLen;

  return Math.max(overlap, editSim);
}

export type TrackMatchHints = {
  title: string;
  artist: string;
};

export type TrackMatchCandidate = TrackMatchHints & {
  [key: string]: unknown;
};

/** Score how well a candidate matches reference title/artist (0–1). */
export function scoreTrackMatch(
  reference: TrackMatchHints,
  candidate: TrackMatchHints,
): number {
  const titleScore = stringSimilarity(reference.title, candidate.title);
  const artistScore = stringSimilarity(reference.artist, candidate.artist);
  return titleScore * 0.65 + artistScore * 0.35;
}

/** Score below which a match is an obvious mismatch. */
export function isObviousMismatch(
  reference: TrackMatchHints,
  candidate: TrackMatchHints,
): boolean {
  return scoreTrackMatch(reference, candidate) < getMismatchThreshold();
}

/** Pick the best matching candidate that is not an obvious mismatch, or null. */
export function pickBestMatch<T extends TrackMatchCandidate>(
  reference: TrackMatchHints,
  candidates: T[],
  languagePref?: LanguagePreference,
): T | null {
  let best: T | null = null;
  let bestScore = 0;
  const threshold = getMismatchThreshold();

  for (const candidate of candidates) {
    let score = scoreTrackMatch(reference, candidate);
    if (
      languagePref &&
      candidateMatchesPreference(candidate, languagePref)
    ) {
      score = Math.min(1, score + 0.05);
    }
    if (score > bestScore) {
      bestScore = score;
      best = candidate;
    }
  }

  if (!best || bestScore < threshold) return null;
  return best;
}
