import type { SongMetadata } from "../types";
import { pickBestMatch, type TrackMatchHints } from "./match";
import type { LanguagePreference } from "./language";

export async function fetchAppleTrack(
  trackId: string,
  sourceUrl: string,
): Promise<SongMetadata | null> {
  const res = await fetch(
    `https://itunes.apple.com/lookup?id=${trackId}&entity=song`,
  );
  if (!res.ok) return null;

  const data = (await res.json()) as {
    resultCount: number;
    results: {
      trackId: number;
      trackName: string;
      artistName: string;
      collectionName: string;
      artworkUrl100: string;
      trackTimeMillis: number;
      trackViewUrl: string;
      isrc?: string;
    }[];
  };

  const track = data.results.find((r) => String(r.trackId) === trackId) ?? data.results[0];
  if (!track) return null;

  const art = track.artworkUrl100.replace("100x100bb", "600x600bb");

  return {
    platform: "apple",
    platformId: String(track.trackId),
    sourceUrl: sourceUrl || track.trackViewUrl,
    title: track.trackName,
    artist: track.artistName,
    album: track.collectionName,
    albumArt: art,
    duration: Math.round(track.trackTimeMillis / 1000),
    isrc: track.isrc,
  };
}

export async function searchAppleTracks(
  query: string,
  limit = 5,
): Promise<SongMetadata[]> {
  const params = new URLSearchParams({
    term: query,
    media: "music",
    entity: "song",
    limit: String(limit),
  });
  const res = await fetch(`https://itunes.apple.com/search?${params}`);
  if (!res.ok) return [];

  const data = (await res.json()) as {
    results: {
      trackId: number;
      trackName: string;
      artistName: string;
      collectionName: string;
      artworkUrl100: string;
      trackTimeMillis: number;
      trackViewUrl: string;
    }[];
  };

  return (data.results ?? []).map((track) => ({
    platform: "apple" as const,
    platformId: String(track.trackId),
    sourceUrl: track.trackViewUrl,
    title: track.trackName,
    artist: track.artistName,
    album: track.collectionName,
    albumArt: track.artworkUrl100.replace("100x100bb", "600x600bb"),
    duration: Math.round(track.trackTimeMillis / 1000),
  }));
}

export async function searchApple(
  query: string,
  hints?: TrackMatchHints,
  languagePref?: LanguagePreference,
): Promise<SongMetadata | null> {
  const results = await searchAppleTracks(query, hints ? 8 : 1);
  if (!results.length) return null;
  if (!hints) return results[0];
  return pickBestMatch(hints, results, languagePref);
}
