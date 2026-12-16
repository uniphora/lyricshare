import type { SongMetadata } from "../types";
import { pickBestMatch, type TrackMatchHints } from "./match";
import type { LanguagePreference } from "./language";

type DeezerTrack = {
  id: number;
  title: string;
  link: string;
  duration: number;
  artist: { name: string };
  album?: { title?: string; cover_medium?: string };
};

export async function searchDeezerTracks(
  query: string,
  limit = 5,
): Promise<SongMetadata[]> {
  try {
    const params = new URLSearchParams({ q: query, limit: String(limit) });
    const res = await fetch(`https://api.deezer.com/search?${params}`, {
      next: { revalidate: 3600 },
    });
    if (!res.ok) return [];

    const data = (await res.json()) as { data?: DeezerTrack[] };
    return (data.data ?? []).map((track) => ({
      platform: "deezer" as const,
      platformId: String(track.id),
      sourceUrl: track.link,
      title: track.title,
      artist: track.artist.name,
      album: track.album?.title,
      albumArt: track.album?.cover_medium,
      duration: track.duration,
    }));
  } catch {
    return [];
  }
}

export async function searchDeezer(
  query: string,
  hints?: TrackMatchHints,
  languagePref?: LanguagePreference,
): Promise<SongMetadata | null> {
  const results = await searchDeezerTracks(query, hints ? 8 : 1);
  if (!results.length) return null;
  if (!hints) return results[0];
  return pickBestMatch(hints, results, languagePref);
}
