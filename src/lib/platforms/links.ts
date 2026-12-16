import { searchApple } from "../metadata/apple";
import { searchDeezer } from "../metadata/deezer";
import {
  detectLanguagePreference,
  sanitizeYouTubeArtist,
} from "../metadata/language";
import { isObviousMismatch } from "../metadata/match";
import { searchSpotifyTrackWithFallback } from "../metadata/spotify";
import { searchYouTubeFirst } from "../metadata/youtube";
import type { PlatformLink, SongMetadata } from "../types";
import { fetchPlatformLinks } from "./songlink";

const PLATFORM_META: Record<string, { name: string; color: string }> = {
  spotify: { name: "Spotify", color: "#1DB954" },
  appleMusic: { name: "Apple Music", color: "#FA243C" },
  youtubeMusic: { name: "YouTube Music", color: "#FF0000" },
  youtube: { name: "YouTube", color: "#FF0000" },
  deezer: { name: "Deezer", color: "#A238FF" },
  tidal: { name: "Tidal", color: "#000000" },
  amazonMusic: { name: "Amazon Music", color: "#25D1DA" },
  soundcloud: { name: "SoundCloud", color: "#FF5500" },
  pandora: { name: "Pandora", color: "#005483" },
  napster: { name: "Napster", color: "#007AFF" },
};

function linkKey(platform: string): string {
  return platform.toLowerCase();
}

function upsertLink(links: Map<string, PlatformLink>, link: PlatformLink) {
  const key = linkKey(link.platform);
  if (!links.has(key)) {
    links.set(key, link);
  }
}

function setLinkTrackInfo(
  links: Map<string, PlatformLink>,
  platform: string,
  title: string,
  artist: string,
  create?: Omit<PlatformLink, "trackTitle" | "trackArtist">,
) {
  const key = linkKey(platform);
  const existing = links.get(key);
  if (existing) {
    links.set(key, { ...existing, trackTitle: title, trackArtist: artist });
    return;
  }
  if (create) {
    links.set(key, { ...create, trackTitle: title, trackArtist: artist });
  }
}

function withTrackInfo(
  link: Omit<PlatformLink, "trackTitle" | "trackArtist">,
  title: string,
  artist: string,
): PlatformLink {
  return { ...link, trackTitle: title, trackArtist: artist };
}

function withoutTrackInfo(link: PlatformLink): PlatformLink {
  const { trackTitle: _t, trackArtist: _a, ...rest } = link;
  return rest;
}

function sourceLinkPlatforms(platform: string): string[] {
  switch (platform) {
    case "spotify":
      return ["spotify"];
    case "apple":
      return ["appleMusic"];
    case "youtube":
      return ["youtubeMusic", "youtube"];
    case "deezer":
      return ["deezer"];
    case "tidal":
      return ["tidal"];
    case "amazon":
      return ["amazonMusic"];
    default:
      return [];
  }
}

/** Build links from known IDs on the metadata object. */
export function buildPlatformLinks(
  meta: SongMetadata,
  display?: { title: string; artist: string },
): PlatformLink[] {
  const links = new Map<string, PlatformLink>();
  const label = display ?? { title: meta.title, artist: meta.artist };
  const spotifyId =
    meta.spotifyId ?? (meta.platform === "spotify" ? meta.platformId : undefined);
  const videoId =
    meta.videoId ?? (meta.platform === "youtube" ? meta.platformId : undefined);

  if (spotifyId) {
    upsertLink(
      links,
      withTrackInfo(
        {
          platform: "spotify",
          name: PLATFORM_META.spotify.name,
          url: `https://open.spotify.com/track/${spotifyId}`,
          color: PLATFORM_META.spotify.color,
        },
        label.title,
        label.artist,
      ),
    );
  }

  if (videoId) {
    upsertLink(
      links,
      withTrackInfo(
        {
          platform: "youtubeMusic",
          name: PLATFORM_META.youtubeMusic.name,
          url: `https://music.youtube.com/watch?v=${videoId}`,
          color: PLATFORM_META.youtubeMusic.color,
        },
        label.title,
        label.artist,
      ),
    );
    upsertLink(
      links,
      withTrackInfo(
        {
          platform: "youtube",
          name: PLATFORM_META.youtube.name,
          url: `https://www.youtube.com/watch?v=${videoId}`,
          color: PLATFORM_META.youtube.color,
        },
        label.title,
        label.artist,
      ),
    );
  }

  if (meta.platform === "apple") {
    upsertLink(
      links,
      withTrackInfo(
        {
          platform: "appleMusic",
          name: PLATFORM_META.appleMusic.name,
          url: meta.sourceUrl,
          color: PLATFORM_META.appleMusic.color,
        },
        label.title,
        label.artist,
      ),
    );
  }

  if (meta.platform === "deezer") {
    upsertLink(
      links,
      withTrackInfo(
        {
          platform: "deezer",
          name: PLATFORM_META.deezer.name,
          url: meta.sourceUrl,
          color: PLATFORM_META.deezer.color,
        },
        label.title,
        label.artist,
      ),
    );
  }

  if (meta.platform === "tidal") {
    upsertLink(
      links,
      withTrackInfo(
        {
          platform: "tidal",
          name: PLATFORM_META.tidal.name,
          url: meta.sourceUrl,
          color: PLATFORM_META.tidal.color,
        },
        label.title,
        label.artist,
      ),
    );
  }

  if (meta.platform === "amazon") {
    upsertLink(
      links,
      withTrackInfo(
        {
          platform: "amazonMusic",
          name: PLATFORM_META.amazonMusic.name,
          url: meta.sourceUrl,
          color: PLATFORM_META.amazonMusic.color,
        },
        label.title,
        label.artist,
      ),
    );
  }

  return Array.from(links.values());
}

/** Search across platforms and merge with direct references. */
export async function buildPlatformLinksAsync(
  meta: SongMetadata,
  sourceNames?: { title: string; artist: string },
): Promise<PlatformLink[]> {
  const source = sourceNames ?? { title: meta.title, artist: meta.artist };
  const langPref = detectLanguagePreference(source.title, source.artist);
  const hints = { title: source.title, artist: source.artist };
  const query = `${source.title} ${source.artist}`.trim();

  const links = new Map<string, PlatformLink>();
  for (const link of buildPlatformLinks(meta)) {
    // Seed URLs only — titles must come from each platform's own data.
    upsertLink(links, withoutTrackInfo(link));
  }

  const songlinkSource =
    meta.sourceUrl ||
    (meta.spotifyId
      ? `https://open.spotify.com/track/${meta.spotifyId}`
      : meta.videoId
        ? `https://music.youtube.com/watch?v=${meta.videoId}`
        : null);

  if (songlinkSource) {
    const songlinkLinks = await fetchPlatformLinks(songlinkSource);
    for (const link of songlinkLinks) {
      const key = linkKey(link.platform);
      const existing = links.get(key);
      if (existing) {
        // Keep our URL; fill in titles from Songlink when we don't have them yet.
        if (!existing.trackTitle && link.trackTitle) {
          links.set(key, {
            ...existing,
            trackTitle: link.trackTitle,
            trackArtist: link.trackArtist,
          });
        }
      } else {
        links.set(key, link);
      }
    }
  }

  const searchTasks: Promise<void>[] = [];

  function acceptCandidate(
    result: { title: string; artist: string } | null,
  ): result is { title: string; artist: string } {
    return Boolean(result && !isObviousMismatch(hints, result));
  }

  function trackLabel(result: { title: string; artist: string }) {
    return {
      title: result.title,
      artist: sanitizeYouTubeArtist(result.artist),
    };
  }

  // Always search so each platform row shows that platform's own title/artist.
  searchTasks.push(
    searchSpotifyTrackWithFallback(hints, langPref).then((result) => {
      if (!acceptCandidate(result)) return;
      const label = trackLabel(result);
      setLinkTrackInfo(links, "spotify", label.title, label.artist, {
        platform: "spotify",
        name: PLATFORM_META.spotify.name,
        url: result!.sourceUrl,
        color: PLATFORM_META.spotify.color,
      });
    }),
  );

  searchTasks.push(
    searchApple(query, hints, langPref).then((result) => {
      if (!acceptCandidate(result)) return;
      const label = trackLabel(result);
      setLinkTrackInfo(links, "appleMusic", label.title, label.artist, {
        platform: "appleMusic",
        name: PLATFORM_META.appleMusic.name,
        url: result!.sourceUrl,
        color: PLATFORM_META.appleMusic.color,
      });
    }),
  );

  searchTasks.push(
    searchYouTubeFirst(query, hints, langPref).then((result) => {
      if (!acceptCandidate(result)) return;
      if (!result?.videoId && !result?.platformId) return;
      const label = trackLabel(result);
      const id = result.videoId ?? result.platformId;
      setLinkTrackInfo(links, "youtubeMusic", label.title, label.artist, {
        platform: "youtubeMusic",
        name: PLATFORM_META.youtubeMusic.name,
        url: `https://music.youtube.com/watch?v=${id}`,
        color: PLATFORM_META.youtubeMusic.color,
      });
      setLinkTrackInfo(links, "youtube", label.title, label.artist, {
        platform: "youtube",
        name: PLATFORM_META.youtube.name,
        url: `https://www.youtube.com/watch?v=${id}`,
        color: PLATFORM_META.youtube.color,
      });
    }),
  );

  searchTasks.push(
    searchDeezer(query, hints, langPref).then((result) => {
      if (!acceptCandidate(result)) return;
      const label = trackLabel(result);
      setLinkTrackInfo(links, "deezer", label.title, label.artist, {
        platform: "deezer",
        name: PLATFORM_META.deezer.name,
        url: result!.sourceUrl,
        color: PLATFORM_META.deezer.color,
      });
    }),
  );

  await Promise.allSettled(searchTasks);

  // Source platform always keeps the names fetched from that platform's page.
  const sourceArtist = sanitizeYouTubeArtist(source.artist);
  for (const platform of sourceLinkPlatforms(meta.platform)) {
    setLinkTrackInfo(links, platform, source.title, sourceArtist);
  }

  // Hide platforms we couldn't resolve a title for (e.g. Tidal/Pandora fetch miss).
  return Array.from(links.values()).filter((link) =>
    Boolean(link.trackTitle?.trim()),
  );
}
