import { searchYouTubeFirst } from "../metadata/youtube";
import type { PlatformLink, SongMetadata } from "../types";

const YOUTUBE_ID_PATTERNS = [
  /(?:music\.)?youtube\.com\/watch\?v=([a-zA-Z0-9_-]{11})/,
  /youtu\.be\/([a-zA-Z0-9_-]{11})/,
  /(?:music\.)?youtube\.com\/embed\/([a-zA-Z0-9_-]{11})/,
];

export function parseYouTubeVideoId(url: string): string | null {
  for (const pattern of YOUTUBE_ID_PATTERNS) {
    const match = url.match(pattern);
    if (match?.[1]) return match[1];
  }
  return null;
}

export function extractYouTubeIdFromLinks(
  links: PlatformLink[],
): string | null {
  for (const link of links) {
    if (link.platform === "youtubeMusic" || link.platform === "youtube") {
      const id = parseYouTubeVideoId(link.url);
      if (id) return id;
    }
  }
  return null;
}

export async function resolveYouTubeVideoId(
  meta: SongMetadata,
  platformLinks: PlatformLink[],
): Promise<string | null> {
  if (meta.platform === "youtube") return meta.platformId;
  if (meta.videoId) return meta.videoId;

  const fromLinks = extractYouTubeIdFromLinks(platformLinks);
  if (fromLinks) return fromLinks;

  const search = await searchYouTubeFirst(`${meta.artist} ${meta.title}`);
  return search?.videoId ?? search?.platformId ?? null;
}
