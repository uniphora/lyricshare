import type { LyricsResult, SearchSongInfo } from "../types";
import { ProviderError } from "./errors";
import { parseTtmlToLines, ttmlToPlain } from "./ttml";

/**
 * Better Lyrics public TTML endpoint (often syllable-synced).
 * Cached hits need no API key.
 */
export async function fetchBetterLyrics(
  info: SearchSongInfo,
): Promise<LyricsResult | null> {
  const params = new URLSearchParams({
    s: info.title,
    a: info.artist,
    al: info.album || info.title,
    d: String(Math.round(info.songDuration || 0) || 180),
  });

  try {
    const res = await fetch(
      `https://api.betterlyrics.org/getLyrics?${params}`,
      {
        headers: { "User-Agent": "LShare/1.0" },
        signal: AbortSignal.timeout(12_000),
      },
    );

    if (res.status === 404 || res.status === 401) return null;
    if (!res.ok) {
      throw new ProviderError(
        "betterlyrics",
        `Better Lyrics request failed (${res.status})`,
      );
    }

    const data = (await res.json()) as { ttml?: string; error?: string };
    const ttml = data.ttml?.trim();
    if (!ttml) return null;

    const lines = parseTtmlToLines(ttml);
    const lyrics = ttmlToPlain(ttml);
    if (!lines.length && !lyrics) return null;

    return {
      provider: "betterlyrics",
      lyrics,
      lines: lines.length ? lines : undefined,
      synced: lines.length > 0,
    };
  } catch (error) {
    if (error instanceof ProviderError) throw error;
    throw new ProviderError(
      "betterlyrics",
      error instanceof Error
        ? `Better Lyrics failed: ${error.message}`
        : "Better Lyrics failed",
    );
  }
}
