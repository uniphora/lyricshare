import type { SongMetadata } from "../types";
import {
  isObviousMismatch,
  pickBestMatch,
  type TrackMatchHints,
} from "./match";
import type { LanguagePreference } from "./language";

type EmbedImage = { url: string; maxWidth?: number; maxHeight?: number };

type EmbedEntity = {
  type?: string;
  id?: string;
  name?: string;
  title?: string;
  artists?: { name: string }[];
  duration?: number;
  visualIdentity?: { image?: EmbedImage[] };
};

type EmbedTrackState = {
  /** Legacy embed shape */
  entity?: EmbedEntity;
  /** Current embed shape (2025+) */
  data?: { entity?: EmbedEntity };
  settings?: {
    session?: {
      accessToken?: string;
      accessTokenExpirationTimestampMs?: number;
    };
  };
};

type EmbedPageData = {
  props?: { pageProps?: { state?: EmbedTrackState } };
};

let embedToken: { token: string; expires: number } | null = null;

function pickBestArt(images: EmbedImage[] | undefined): string | undefined {
  if (!images?.length) return undefined;
  const sorted = [...images].sort(
    (a, b) => (b.maxWidth ?? 0) - (a.maxWidth ?? 0),
  );
  return sorted[0]?.url;
}

function entityFromState(state: EmbedTrackState | null): EmbedEntity | null {
  return state?.data?.entity ?? state?.entity ?? null;
}

async function fetchEmbedState(
  path: string,
): Promise<EmbedTrackState | null> {
  try {
    const res = await fetch(`https://open.spotify.com/embed/${path}`, {
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
      },
      next: { revalidate: 300 },
    });
    if (!res.ok) return null;

    const html = await res.text();
    const match = html.match(
      /<script id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/,
    );
    if (!match?.[1]) return null;

    const data = JSON.parse(match[1]) as EmbedPageData;
    return data.props?.pageProps?.state ?? null;
  } catch {
    return null;
  }
}

async function getEmbedAccessToken(): Promise<string | null> {
  if (embedToken && embedToken.expires > Date.now()) {
    return embedToken.token;
  }

  const state = await fetchEmbedState("track/4cOdK2wGLETKBW3PvgPWqT");
  const token = state?.settings?.session?.accessToken;
  const expiresMs = state?.settings?.session?.accessTokenExpirationTimestampMs;
  if (!token) return null;

  embedToken = {
    token,
    expires: (expiresMs ?? Date.now() + 3_600_000) - 60_000,
  };
  return token;
}

function entityToMetadata(
  trackId: string,
  entity: EmbedEntity,
  sourceUrl: string,
): SongMetadata {
  return {
    platform: "spotify",
    platformId: trackId,
    spotifyId: trackId,
    sourceUrl,
    title: entity.title ?? entity.name ?? "Unknown",
    artist: entity.artists?.map((a) => a.name).join(", ") ?? "Unknown Artist",
    albumArt: pickBestArt(entity.visualIdentity?.image),
    duration: entity.duration ? Math.round(entity.duration / 1000) : 0,
  };
}

async function fetchFromTrackPage(
  url: string,
  trackId: string,
): Promise<SongMetadata | null> {
  try {
    const res = await fetch(url, {
      headers: { "User-Agent": "Mozilla/5.0 (compatible; LShare/1.0)" },
      next: { revalidate: 3600 },
    });
    if (!res.ok) return null;

    const html = await res.text();
    const ldMatch = html.match(
      /type="application\/ld\+json">([\s\S]*?)<\/script>/,
    );
    const title =
      html.match(/property="og:title"\s+content="([^"]+)"/)?.[1] ??
      (ldMatch?.[1] ? (JSON.parse(ldMatch[1]) as { name?: string }).name : undefined);
    const description = html.match(
      /property="og:description"\s+content="([^"]+)"/,
    )?.[1];
    const image = html.match(/property="og:image"\s+content="([^"]+)"/)?.[1];

    if (!title) return null;

    const parts = description?.split(" · ") ?? [];
    const artist = parts[0] ?? "Unknown Artist";
    const album =
      parts.length >= 3 && parts[2] === "Song" ? parts[1] : undefined;

    return {
      platform: "spotify",
      platformId: trackId,
      spotifyId: trackId,
      sourceUrl: url,
      title,
      artist,
      album,
      albumArt: image,
      duration: 0,
    };
  } catch {
    return null;
  }
}

async function fetchFromWebApi(trackId: string, sourceUrl: string): Promise<SongMetadata | null> {
  const token = await getEmbedAccessToken();
  if (!token) return null;

  try {
    const res = await fetch(`https://api.spotify.com/v1/tracks/${trackId}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) return null;

    const track = (await res.json()) as {
      name?: string;
      duration_ms?: number;
      artists?: { name: string }[];
      album?: { name?: string; images?: { url: string }[] };
    };

    if (!track.name) return null;

    return {
      platform: "spotify",
      platformId: trackId,
      spotifyId: trackId,
      sourceUrl,
      title: track.name,
      artist: track.artists?.map((a) => a.name).join(", ") ?? "Unknown Artist",
      album: track.album?.name,
      albumArt: track.album?.images?.[0]?.url,
      duration: track.duration_ms ? Math.round(track.duration_ms / 1000) : 0,
    };
  } catch {
    return null;
  }
}

export async function fetchSpotifyTrack(
  trackId: string,
  sourceUrl: string,
): Promise<SongMetadata | null> {
  const url = sourceUrl || `https://open.spotify.com/track/${trackId}`;
  const state = await fetchEmbedState(`track/${trackId}`);
  const entity = entityFromState(state);

  if (entity?.id || entity?.name || entity?.title) {
    const fromEmbed = entityToMetadata(trackId, entity, url);
    if (fromEmbed.albumArt) return fromEmbed;

    // Embed sometimes omits images — fill from page / API.
    const page = await fetchFromTrackPage(url, trackId);
    if (page?.albumArt) return { ...fromEmbed, albumArt: page.albumArt, album: page.album ?? fromEmbed.album };
    const api = await fetchFromWebApi(trackId, url);
    if (api?.albumArt) {
      return {
        ...fromEmbed,
        albumArt: api.albumArt,
        album: api.album ?? fromEmbed.album,
        duration: fromEmbed.duration || api.duration,
      };
    }
    return fromEmbed;
  }

  const fromApi = await fetchFromWebApi(trackId, url);
  if (fromApi?.albumArt) return fromApi;

  return fetchFromTrackPage(url, trackId) ?? fromApi;
}

export async function searchSpotifyTrack(
  query: string,
  hints?: TrackMatchHints,
  languagePref?: LanguagePreference,
): Promise<SongMetadata | null> {
  const results = await searchSpotifyTracks(query, hints ? 8 : 1);
  if (!results.length) return null;
  if (!hints) return results[0];

  return pickBestMatch(hints, results, languagePref);
}

export async function searchSpotifyTracks(
  query: string,
  limit = 5,
): Promise<SongMetadata[]> {
  const token = await getEmbedAccessToken();
  if (!token) return [];

  try {
    const params = new URLSearchParams({
      q: query,
      type: "track",
      limit: String(limit),
    });
    const res = await fetch(`https://api.spotify.com/v1/search?${params}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) return [];

    const data = (await res.json()) as {
      tracks?: {
        items?: {
          id: string;
          name: string;
          duration_ms: number;
          external_urls?: { spotify?: string };
          album?: { name?: string; images?: { url: string }[] };
          artists?: { name: string }[];
        }[];
      };
    };

    return (data.tracks?.items ?? []).map((track) => ({
      platform: "spotify" as const,
      platformId: track.id,
      spotifyId: track.id,
      sourceUrl: track.external_urls?.spotify ?? `https://open.spotify.com/track/${track.id}`,
      title: track.name,
      artist: track.artists?.map((a) => a.name).join(", ") ?? "Unknown Artist",
      album: track.album?.name,
      albumArt: track.album?.images?.[0]?.url,
      duration: Math.round(track.duration_ms / 1000),
    }));
  } catch {
    return [];
  }
}

/** Try "title artist" then title-only before giving up. Rejects obvious mismatches. */
export async function searchSpotifyTrackWithFallback(
  hints: TrackMatchHints,
  languagePref?: LanguagePreference,
): Promise<SongMetadata | null> {
  const queries = [
    `${hints.title} ${hints.artist}`.trim(),
    hints.title.trim(),
  ].filter((query, index, all) => query && all.indexOf(query) === index);

  for (const query of queries) {
    const match = await searchSpotifyTrack(query, hints, languagePref);
    if (match && !isObviousMismatch(hints, match)) return match;
  }

  return null;
}

/** Use Spotify search to enrich metadata from title/artist hints. */
export async function enrichWithSpotify(
  hints: { title: string; artist: string; album?: string },
  languagePref?: LanguagePreference,
): Promise<SongMetadata | null> {
  const match = await searchSpotifyTrackWithFallback(hints, languagePref);
  if (!match) return null;

  return {
    ...match,
    album: match.album ?? hints.album,
  };
}
