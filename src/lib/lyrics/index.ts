import { fetchAppleLyrics } from "./apple";
import { fetchBetterLyrics } from "./betterlyrics";
import { fetchGeniusLyrics } from "./genius";
import { fetchLRCLibLyrics } from "./lrclib";
import { fetchLyricsOvh } from "./lyricsovh";
import { fetchMegalobizLyrics } from "./megalobiz";
import { isProviderDisabled } from "../admin/settings";
import { fetchUnisonLyrics } from "./unison";
import { fetchYTMusicLyrics } from "./youtube";
import {
  ProviderError,
  toProviderErrorInfo,
  type ProviderErrorInfo,
} from "./errors";
import {
  pickBestLyrics,
  PROVIDER_PRIORITY,
  type LyricsResult,
  type ProviderName,
  type SearchSongInfo,
  type SongMetadata,
} from "../types";
import { lyricsLookValid } from "./quality";

function toSearchInfo(meta: SongMetadata): SearchSongInfo {
  const appleTrackId =
    meta.platform === "apple" && /^\d+$/.test(meta.platformId)
      ? meta.platformId
      : undefined;

  return {
    title: meta.title,
    artist: meta.artist,
    album: meta.album,
    songDuration: meta.duration,
    videoId:
      meta.videoId ??
      (meta.platform === "youtube" ? meta.platformId : undefined),
    tags: meta.tags,
    platformId: appleTrackId,
    spotifyId: meta.spotifyId,
  };
}

const FETCHERS: Record<
  ProviderName,
  (info: SearchSongInfo) => Promise<LyricsResult | null>
> = {
  apple: fetchAppleLyrics,
  betterlyrics: fetchBetterLyrics,
  unison: fetchUnisonLyrics,
  lrclib: fetchLRCLibLyrics,
  youtube: fetchYTMusicLyrics,
  megalobiz: fetchMegalobizLyrics,
  genius: fetchGeniusLyrics,
  lyricsovh: fetchLyricsOvh,
};

function sanitizeResult(result: LyricsResult | null): LyricsResult | null {
  if (!result) return null;
  if (!lyricsLookValid(result.lyrics, result.lines)) return null;
  return result;
}

async function runFetcher(
  provider: ProviderName,
  info: SearchSongInfo,
): Promise<{ result: LyricsResult | null; error?: ProviderErrorInfo }> {
  try {
    const raw = await FETCHERS[provider](info);
    const result = sanitizeResult(raw);
    if (raw && !result) {
      return {
        result: null,
        error: {
          provider,
          message: `${provider} returned unusable/gibberish lyrics`,
        },
      };
    }
    return { result };
  } catch (error) {
    if (error instanceof ProviderError) {
      return { result: null, error: toProviderErrorInfo(provider, error) };
    }
    return {
      result: null,
      error: toProviderErrorInfo(provider, error),
    };
  }
}

export async function fetchLyricsFromProvider(
  provider: ProviderName,
  meta: SongMetadata,
): Promise<{ result: LyricsResult | null; error?: ProviderErrorInfo }> {
  if (isProviderDisabled(provider)) {
    return {
      result: null,
      error: { provider, message: "Provider is disabled in admin settings" },
    };
  }

  const info = toSearchInfo(meta);
  if (!FETCHERS[provider]) {
    return {
      result: null,
      error: { provider, message: "Unknown lyrics provider" },
    };
  }

  if (provider === "youtube" && !info.videoId) {
    return {
      result: null,
      error: {
        provider,
        message: "No YouTube video ID available for this track",
      },
    };
  }

  return runFetcher(provider, info);
}

export type LyricsSweep = {
  results: (LyricsResult | null)[];
  errors: ProviderErrorInfo[];
  best: LyricsResult | null;
};

export async function fetchAllLyricsProviders(
  meta: SongMetadata,
): Promise<LyricsSweep> {
  const info = toSearchInfo(meta);
  const results: (LyricsResult | null)[] = [];
  const errors: ProviderErrorInfo[] = [];

  for (const provider of PROVIDER_PRIORITY) {
    if (isProviderDisabled(provider)) {
      results.push(null);
      continue;
    }

    if (provider === "youtube" && !info.videoId) {
      results.push(null);
      errors.push({
        provider,
        message: "No YouTube video ID available for this track",
      });
      continue;
    }

    const outcome = await runFetcher(provider, info);
    results.push(outcome.result);
    if (outcome.error) errors.push(outcome.error);
  }

  return { results, errors, best: pickBestLyrics(results) };
}

export async function fetchAllLyrics(
  meta: SongMetadata,
): Promise<LyricsSweep> {
  return fetchAllLyricsProviders(meta);
}

export type { LyricsResult };
export type { ProviderErrorInfo };
