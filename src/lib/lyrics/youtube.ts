import type { LyricsResult, SearchSongInfo } from "../types";
import { ProviderError } from "./errors";
import {
  fetchMusicLyricsByTrackId,
  resolveMusicTrackId,
} from "../youtube/music-api";

export async function fetchYTMusicLyrics(
  info: SearchSongInfo,
): Promise<LyricsResult | null> {
  const videoId = info.videoId;
  if (!videoId) {
    throw new ProviderError(
      "youtube",
      "No YouTube video ID available for this track",
    );
  }

  try {
    const trackId = await resolveMusicTrackId(
      videoId,
      info.title,
      info.artist,
    );
    const lyrics = await fetchMusicLyricsByTrackId(trackId);
    if (!lyrics) {
      throw new ProviderError(
        "youtube",
        "YouTube Music has no lyrics for this track",
      );
    }

    const plain =
      lyrics.plain ??
      lyrics.lines
        ?.map((line) => line.text)
        .filter(Boolean)
        .join("\n");

    if (!plain && !lyrics.lines?.length) {
      throw new ProviderError(
        "youtube",
        "YouTube Music returned empty lyrics",
      );
    }

    return {
      provider: "youtube",
      lyrics: plain,
      lines: lyrics.lines,
      synced: Boolean(lyrics.lines?.length),
    };
  } catch (error) {
    if (error instanceof ProviderError) throw error;
    throw new ProviderError(
      "youtube",
      error instanceof Error
        ? `YouTube Music lyrics failed: ${error.message}`
        : "YouTube Music lyrics failed",
    );
  }
}
