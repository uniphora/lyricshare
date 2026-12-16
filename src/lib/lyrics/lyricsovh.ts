import type { LyricsResult, SearchSongInfo } from "../types";
import { ProviderError } from "./errors";

/** Plain-text last-resort lyrics (no sync). */
export async function fetchLyricsOvh(
  info: SearchSongInfo,
): Promise<LyricsResult | null> {
  const artist = encodeURIComponent(info.artist.split(/[,&]/)[0]?.trim() || info.artist);
  const title = encodeURIComponent(info.title);

  try {
    const res = await fetch(`https://api.lyrics.ovh/v1/${artist}/${title}`, {
      headers: { "User-Agent": "LShare/1.0" },
      signal: AbortSignal.timeout(10_000),
    });

    if (res.status === 404) return null;
    if (!res.ok) {
      throw new ProviderError(
        "lyricsovh",
        `lyrics.ovh request failed (${res.status})`,
      );
    }

    const data = (await res.json()) as { lyrics?: string };
    const lyrics = data.lyrics?.replace(/\r\n/g, "\n").trim();
    if (!lyrics) return null;

    return {
      provider: "lyricsovh",
      lyrics,
      synced: false,
    };
  } catch (error) {
    if (error instanceof ProviderError) throw error;
    throw new ProviderError(
      "lyricsovh",
      error instanceof Error
        ? `lyrics.ovh failed: ${error.message}`
        : "lyrics.ovh failed",
    );
  }
}
