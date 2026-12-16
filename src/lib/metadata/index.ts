import type { ParsedUrl } from "../slug";
import { fetchAppleTrack, searchApple } from "./apple";
import {
  fetchFallbackAlbumArt,
  isLowQualityCoverArt,
  withPreferredAlbumArt,
} from "./art";
import {
  detectLanguagePreference,
  sanitizeYouTubeArtist,
} from "./language";
import { isObviousMismatch, scoreTrackMatch } from "./match";
import { getSpotifyTruthThreshold } from "./thresholds";
import {
  enrichWithSpotify,
  fetchSpotifyTrack,
  searchSpotifyTrack,
} from "./spotify";
import { fetchYouTubeTrack, searchYouTubeFirst } from "./youtube";
import type { SongMetadata } from "../types";

function sanitizeMetadata(meta: SongMetadata): SongMetadata {
  if (meta.platform !== "youtube") return meta;
  return { ...meta, artist: sanitizeYouTubeArtist(meta.artist) };
}

export type EnrichedMetadata = {
  metadata: SongMetadata;
  /** Spotify match score against the reference metadata, or null if no Spotify hit. */
  spotifyScore: number | null;
  original: SongMetadata;
};

export async function enrichMetadataWithSpotify(
  base: SongMetadata,
): Promise<EnrichedMetadata> {
  const original = sanitizeMetadata(base);

  if (original.platform === "spotify") {
    // Spotify-native tracks should already carry scdn/spotifycdn art; if not, try page/API via re-fetch.
    if (!isLowQualityCoverArt(original.albumArt) && original.albumArt) {
      return { metadata: original, spotifyScore: 1, original };
    }
    const refreshed = await fetchSpotifyTrack(
      original.platformId,
      original.sourceUrl,
    );
    if (refreshed?.albumArt) {
      return {
        metadata: withPreferredAlbumArt(original, refreshed.albumArt, refreshed.album),
        spotifyScore: 1,
        original,
      };
    }
    return { metadata: original, spotifyScore: 1, original };
  }

  const spotify = await enrichWithSpotify(
    {
      title: original.title,
      artist: original.artist,
      album: original.album,
    },
    detectLanguagePreference(original.title, original.artist),
  );

  if (!spotify) {
    // Spotify search often 429s — still upgrade YouTube thumbs via Apple/Deezer.
    if (isLowQualityCoverArt(original.albumArt)) {
      const fallback = await fetchFallbackAlbumArt({
        title: original.title,
        artist: original.artist,
      });
      if (fallback?.albumArt) {
        return {
          metadata: withPreferredAlbumArt(
            original,
            fallback.albumArt,
            fallback.album,
          ),
          spotifyScore: null,
          original,
        };
      }
    }
    return { metadata: original, spotifyScore: null, original };
  }

  const reference = { title: original.title, artist: original.artist };
  const candidate = { title: spotify.title, artist: spotify.artist };
  const score = scoreTrackMatch(reference, candidate);

  if (isObviousMismatch(reference, candidate)) {
    return { metadata: original, spotifyScore: score, original };
  }

  const spotifyId = spotify.spotifyId ?? spotify.platformId;
  const useSpotifyDisplay = score >= getSpotifyTruthThreshold();

  // Always prefer Spotify cover when the match is plausible — title/artist stay gated.
  const albumArt = spotify.albumArt ?? original.albumArt;

  const metadata: SongMetadata = useSpotifyDisplay
    ? {
        ...original,
        title: spotify.title,
        artist: spotify.artist,
        album: spotify.album ?? original.album,
        albumArt,
        duration: spotify.duration || original.duration,
        spotifyId,
      }
    : {
        ...original,
        album: original.album ?? spotify.album,
        albumArt: withPreferredAlbumArt(original, albumArt).albumArt,
        spotifyId,
        duration: original.duration || spotify.duration,
      };

  return { metadata, spotifyScore: score, original };
}

export async function resolveMetadata(
  parsed: ParsedUrl,
): Promise<SongMetadata | null> {
  let metadata: SongMetadata | null = null;

  switch (parsed.platform) {
    case "spotify":
      metadata = await fetchSpotifyTrack(parsed.id, parsed.url);
      break;
    case "apple":
      metadata = await fetchAppleTrack(parsed.id, parsed.url);
      break;
    case "youtube":
      // Throws YouTubeMetadataError with a readable message on hard failure.
      metadata = await fetchYouTubeTrack(parsed.id, parsed.url);
      break;
    default:
      return null;
  }

  return metadata ? sanitizeMetadata(metadata) : null;
}

export async function searchMetadata(query: string): Promise<SongMetadata | null> {
  // Prefer Spotify catalog metadata (incl. cover art) when search works.
  const spotify = await searchSpotifyTrack(query);
  if (spotify?.albumArt) return spotify;

  const ytm = await searchYouTubeFirst(query);
  if (ytm) {
    const sanitized = sanitizeMetadata(ytm);
    const enriched = await enrichMetadataWithSpotify(sanitized);
    return enriched.metadata;
  }

  if (spotify) return spotify;

  const apple = await searchApple(query);
  return apple ? sanitizeMetadata(apple) : null;
}

export { searchYouTube } from "./youtube";
export { enrichWithSpotify, searchSpotifyTrack } from "./spotify";
