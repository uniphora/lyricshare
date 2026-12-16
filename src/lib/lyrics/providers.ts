import { getProviderNameOverride, isProviderDisabled } from "../admin/settings";
import type { ProviderName } from "../types";

export type ProviderCodename = {
  id: ProviderName;
  name: string;
  tagline: string;
};

export const LYRICS_PROVIDERS: ProviderCodename[] = [
  { id: "apple", name: "Aurora", tagline: "Clean lines, soft timing" },
  { id: "betterlyrics", name: "Prism", tagline: "Syllable-grade sync" },
  { id: "unison", name: "Halo", tagline: "Community rich sync" },
  { id: "lrclib", name: "Ledger", tagline: "Community LRC archive" },
  { id: "youtube", name: "Yonder", tagline: "Stream-native lyrics" },
  { id: "megalobiz", name: "Loom", tagline: "Scraped karaoke LRC" },
  { id: "genius", name: "Glyph", tagline: "Annotation-grade text" },
  { id: "lyricsovh", name: "Drift", tagline: "Plain-text fallback" },
];

export function getActiveProviders(): ProviderCodename[] {
  return LYRICS_PROVIDERS.filter((p) => !isProviderDisabled(p.id)).map((p) => ({
    ...p,
    name: getProviderNameOverride(p.id) ?? p.name,
  }));
}

export function getProviderCodename(id: string | null): string | null {
  if (!id) return null;
  const provider = LYRICS_PROVIDERS.find((p) => p.id === id);
  if (!provider) return id;
  return getProviderNameOverride(id) ?? provider.name;
}

export function isValidProvider(id: string): id is ProviderName {
  return LYRICS_PROVIDERS.some((p) => p.id === id) && !isProviderDisabled(id);
}
