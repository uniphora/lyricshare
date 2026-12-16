import { searchApple } from "./apple";
import { searchDeezer } from "./deezer";
import { isObviousMismatch } from "./match";
import type { SongMetadata } from "../types";

/** YouTube (and similar) thumbs are fine for video, poor as album cover. */
export function isLowQualityCoverArt(url: string | null | undefined): boolean {
  if (!url) return true;
  return /ytimg\.com|i1\.ytimg|ggpht\.com|googleusercontent\.com\/yt/i.test(url);
}

export function preferCoverArt(
  preferred: string | null | undefined,
  fallback: string | null | undefined,
): string | undefined {
  if (preferred && !isLowQualityCoverArt(preferred)) return preferred;
  if (fallback && !isLowQualityCoverArt(fallback)) return fallback;
  return preferred || fallback || undefined;
}

/** When Spotify enrichment fails / is rate-limited, try Apple then Deezer for cover art. */
export async function fetchFallbackAlbumArt(
  hints: { title: string; artist: string },
): Promise<{ albumArt?: string; album?: string } | null> {
  try {
    const apple = await searchApple(`${hints.title} ${hints.artist}`);
    if (
      apple?.albumArt &&
      !isObviousMismatch(hints, { title: apple.title, artist: apple.artist })
    ) {
      return { albumArt: apple.albumArt, album: apple.album };
    }
  } catch {
    // continue
  }

  try {
    const deezer = await searchDeezer(`${hints.title} ${hints.artist}`, hints);
    if (deezer?.albumArt) {
      return { albumArt: deezer.albumArt, album: deezer.album };
    }
  } catch {
    // continue
  }

  return null;
}

export function withPreferredAlbumArt(
  meta: SongMetadata,
  candidateArt?: string | null,
  candidateAlbum?: string | null,
): SongMetadata {
  const albumArt = preferCoverArt(candidateArt, meta.albumArt);
  return {
    ...meta,
    albumArt,
    album: meta.album ?? candidateAlbum ?? undefined,
  };
}
