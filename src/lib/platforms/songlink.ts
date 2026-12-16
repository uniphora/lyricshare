import type { PlatformLink } from "../types";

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

type SonglinkEntity = {
  title?: string;
  artistName?: string | string[];
};

type SonglinkResponse = {
  linksByPlatform?: Record<
    string,
    { url: string; entityUniqueId?: string }
  >;
  entitiesByUniqueId?: Record<string, SonglinkEntity>;
};

function formatArtistName(artistName: string | string[] | undefined): string | undefined {
  if (!artistName) return undefined;
  if (Array.isArray(artistName)) {
    const joined = artistName.filter(Boolean).join(", ").trim();
    return joined || undefined;
  }
  const trimmed = artistName.trim();
  return trimmed || undefined;
}

export async function fetchPlatformLinks(
  sourceUrl: string,
): Promise<PlatformLink[]> {
  try {
    const params = new URLSearchParams({ url: sourceUrl, userCountry: "US" });
    const res = await fetch(
      `https://api.song.link/v1-alpha.1/links?${params}`,
    );
    if (!res.ok) return [];

    const data = (await res.json()) as SonglinkResponse;
    const entities = data.entitiesByUniqueId ?? {};

    const links: PlatformLink[] = [];
    for (const [key, val] of Object.entries(data.linksByPlatform ?? {})) {
      const meta = PLATFORM_META[key] ?? {
        name: key.replace(/([A-Z])/g, " $1").trim(),
        color: "#666666",
      };
      const entity = val.entityUniqueId
        ? entities[val.entityUniqueId]
        : undefined;
      const trackTitle = entity?.title?.trim() || undefined;
      const trackArtist = formatArtistName(entity?.artistName);

      links.push({
        platform: key,
        name: meta.name,
        url: val.url,
        color: meta.color,
        ...(trackTitle ? { trackTitle, trackArtist } : {}),
      });
    }

    return links;
  } catch {
    return [];
  }
}
