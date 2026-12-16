export type LanguagePreference = "english" | "cjk" | "korean" | "cyrillic" | "other";

const CJK_RE = /[\u3040-\u309f\u30a0-\u30ff\u4e00-\u9fff]/;
const KOREAN_RE = /[\uac00-\ud7af\u3130-\u318f]/;
const CYRILLIC_RE = /[\u0400-\u04ff]/;

/** Strip auto-generated YouTube Music "Topic" channel suffix from artist names. */
export function sanitizeYouTubeArtist(artist: string): string {
  return artist.replace(/\s*-\s*Topic\s*$/i, "").trim() || artist;
}

export function isPrimarilyEnglish(text: string): boolean {
  const letters = text.replace(/[^\p{L}]/gu, "");
  if (!letters.length) return true;
  const latin = (letters.match(/[\u0000-\u024f]/g) ?? []).length;
  return latin / letters.length > 0.8;
}

export function detectLanguagePreference(
  title: string,
  artist: string,
): LanguagePreference {
  const combined = `${title} ${artist}`;
  if (KOREAN_RE.test(combined)) return "korean";
  if (CJK_RE.test(combined)) return "cjk";
  if (CYRILLIC_RE.test(combined)) return "cyrillic";
  if (isPrimarilyEnglish(combined)) return "english";
  return "other";
}

export function matchesLanguagePreference(
  text: string,
  pref: LanguagePreference,
): boolean {
  switch (pref) {
    case "english":
      return isPrimarilyEnglish(text);
    case "cjk":
      return CJK_RE.test(text);
    case "korean":
      return KOREAN_RE.test(text);
    case "cyrillic":
      return CYRILLIC_RE.test(text);
    case "other":
      return true;
  }
}

export function candidateMatchesPreference(
  candidate: { title: string; artist: string },
  pref: LanguagePreference,
): boolean {
  const combined = `${candidate.title} ${candidate.artist}`;
  return matchesLanguagePreference(combined, pref);
}

type NamedTrack = { title: string; artist: string };

/**
 * Pick canonical title/artist in the reference language.
 * Falls back to English variants, then the reference itself.
 */
export function resolveCanonicalNames(
  reference: NamedTrack,
  candidates: NamedTrack[],
  pref: LanguagePreference = detectLanguagePreference(
    reference.title,
    reference.artist,
  ),
): NamedTrack {
  const sameLang = candidates.find((c) => candidateMatchesPreference(c, pref));
  if (sameLang) return { title: sameLang.title, artist: sameLang.artist };

  if (pref !== "english") {
    const english = candidates.find((c) =>
      candidateMatchesPreference(c, "english"),
    );
    if (english) return { title: english.title, artist: english.artist };
  }

  return { title: reference.title, artist: reference.artist };
}
