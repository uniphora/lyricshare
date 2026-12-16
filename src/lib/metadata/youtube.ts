import type { SongMetadata } from "../types";
import { sanitizeYouTubeArtist } from "./language";
import { pickBestMatch, type TrackMatchHints } from "./match";
import type { LanguagePreference } from "./language";
import { getInnertube } from "../youtube/client";

export class YouTubeMetadataError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "YouTubeMetadataError";
  }
}

function normalizeDuration(
  duration: number | { text: string; seconds: number } | undefined,
): number {
  if (typeof duration === "number") return duration;
  if (duration && typeof duration === "object" && "seconds" in duration) {
    return duration.seconds;
  }
  return 0;
}

async function fetchYouTubeOEmbed(
  videoId: string,
  sourceUrl: string,
): Promise<SongMetadata | null> {
  try {
    const res = await fetch(
      `https://www.youtube.com/oembed?url=${encodeURIComponent(
        `https://www.youtube.com/watch?v=${videoId}`,
      )}&format=json`,
    );
    if (!res.ok) return null;
    const data = (await res.json()) as {
      title?: string;
      author_name?: string;
    };
    if (!data.title) return null;

    return {
      platform: "youtube",
      platformId: videoId,
      sourceUrl:
        sourceUrl || `https://music.youtube.com/watch?v=${videoId}`,
      title: data.title,
      artist: sanitizeYouTubeArtist(data.author_name ?? "Unknown Artist"),
      albumArt: `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
      duration: 0,
      videoId,
    };
  } catch {
    return null;
  }
}

export async function fetchYouTubeTrack(
  videoId: string,
  sourceUrl: string,
): Promise<SongMetadata | null> {
  let innertubeError: string | null = null;

  try {
    const yt = await getInnertube();
    const info = await yt.getInfo(videoId);
    const details = info.basic_info;

    const title = details.title ?? "Unknown";
    const artist = sanitizeYouTubeArtist(details.author ?? "Unknown Artist");
    const duration = normalizeDuration(details.duration);
    const thumbnails = details.thumbnail;
    const albumArt =
      thumbnails?.[thumbnails.length - 1]?.url?.split("?")[0] ??
      thumbnails?.[0]?.url?.split("?")[0];

    return {
      platform: "youtube",
      platformId: videoId,
      sourceUrl: sourceUrl || `https://music.youtube.com/watch?v=${videoId}`,
      title,
      artist,
      albumArt,
      duration,
      videoId,
    };
  } catch (error) {
    innertubeError =
      error instanceof Error ? error.message : "Innertube getInfo failed";
  }

  const oembed = await fetchYouTubeOEmbed(videoId, sourceUrl);
  if (oembed) return oembed;

  throw new YouTubeMetadataError(
    innertubeError
      ? `YouTube Music metadata failed: ${innertubeError}`
      : "YouTube Music metadata failed",
  );
}

export async function searchYouTube(
  query: string,
): Promise<SongMetadata[]> {
  try {
    const yt = await getInnertube();
    const results = await yt.music.search(query, { type: "song" });
    const songs = results.songs?.contents ?? [];

    return songs.slice(0, 8).map((song) => {
      const id = song.id ?? "";
      const artists =
        sanitizeYouTubeArtist(
          song.artists?.map((a) => a.name).join(", ") ?? "Unknown",
        ) || "Unknown";
      const thumbs = song.thumbnails;
      return {
        platform: "youtube" as const,
        platformId: id,
        sourceUrl: `https://music.youtube.com/watch?v=${id}`,
        title: song.title ?? "Unknown",
        artist: artists,
        album: song.album?.name,
        albumArt: thumbs?.[thumbs.length - 1]?.url?.split("?")[0],
        duration: normalizeDuration(song.duration),
        videoId: id,
      };
    });
  } catch (error) {
    console.error(
      "YouTube Music search failed:",
      error instanceof Error ? error.message : error,
    );
    return [];
  }
}

export async function searchYouTubeFirst(
  query: string,
  hints?: TrackMatchHints,
  languagePref?: LanguagePreference,
): Promise<SongMetadata | null> {
  const results = await searchYouTube(query);
  if (!results.length) return null;
  if (!hints) return results[0];
  return pickBestMatch(hints, results, languagePref);
}
