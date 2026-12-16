export type SongMetadata = {
  platform: string;
  platformId: string;
  sourceUrl: string;
  title: string;
  artist: string;
  album?: string;
  albumArt?: string;
  duration: number;
  videoId?: string;
  spotifyId?: string;
  isrc?: string;
  tags?: string[];
};

export type PlatformLink = {
  platform: string;
  name: string;
  url: string;
  color: string;
  trackTitle?: string;
  trackArtist?: string;
};

export type LyricsAttribution = {
  sourceName: string;
  sourceUrl?: string;
  submitterName?: string;
  submitterUrl?: string;
};

export type LyricsResult = {
  provider: string;
  lyrics?: string;
  lines?: import("./lrc").SyncedLine[];
  synced: boolean;
  attribution?: LyricsAttribution;
};

/** Prefer official/synced sources first; pickBestLyrics still elevates any synced hit. */
export const PROVIDER_PRIORITY = [
  "apple",
  "betterlyrics",
  "unison",
  "lrclib",
  "youtube",
  "megalobiz",
  "genius",
  "lyricsovh",
] as const;

export type ProviderName = (typeof PROVIDER_PRIORITY)[number];

export function pickBestLyrics(
  results: (LyricsResult | null)[],
): LyricsResult | null {
  const valid = results.filter((r): r is LyricsResult => r !== null);
  if (!valid.length) return null;

  const synced = valid.filter((r) => r.synced);
  const pool = synced.length ? synced : valid;

  for (const name of PROVIDER_PRIORITY) {
    const match = pool.find((r) => r.provider === name);
    if (match) return match;
  }
  return pool[0] ?? null;
}

export type SearchSongInfo = {
  title: string;
  artist: string;
  album?: string;
  songDuration: number;
  videoId?: string;
  tags?: string[];
  alternativeTitle?: string;
  platformId?: string;
  spotifyId?: string;
};
