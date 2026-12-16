import { cacheSong, deleteCachedSong, getCachedSong, type CachedSong } from "./db";
import {
  fetchAllLyrics,
  fetchAllLyricsProviders,
  fetchLyricsFromProvider,
  type ProviderErrorInfo,
} from "./lyrics";
import { getActiveProviders, getProviderCodename } from "./lyrics/providers";
import { isObviousMismatch } from "./metadata/match";
import { getSpotifyTruthThreshold } from "./metadata/thresholds";
import { detectLanguagePreference } from "./metadata/language";
import { linesToPlainText } from "./lrc";
import { enrichMetadataWithSpotify, resolveMetadata, searchMetadata } from "./metadata";
import { searchYouTubeFirst } from "./metadata/youtube";
import { buildPlatformLinks, buildPlatformLinksAsync } from "./platforms/links";
import type { ProgressReporter, LoadStage } from "./progress";
import { SONG_LOAD_STAGES } from "./progress";
import {
  buildSourceUrl,
  decodeSlug,
  encodeSlug,
  isLikelyUrl,
  parseMusicUrl,
} from "./slug";
import type {
  LyricsAttribution,
  PlatformLink,
  ProviderName,
  SongMetadata,
} from "./types";

const PLATFORM_LABELS: Record<string, string> = {
  spotify: "Spotify",
  apple: "Apple Music",
  youtube: "YouTube Music",
  deezer: "Deezer",
  tidal: "Tidal",
  amazon: "Amazon Music",
};

export type SongPageData = {
  slug: string;
  title: string;
  artist: string;
  album: string | null;
  albumArt: string | null;
  duration: number;
  lyrics: string;
  syncedLines: import("./lrc").SyncedLine[] | null;
  lyricsProvider: string | null;
  lyricsProviderName: string | null;
  lyricsAttribution: LyricsAttribution | null;
  isSynced: boolean;
  platformLinks: PlatformLink[];
  sourceUrl: string;
  platform: string;
  videoId: string | null;
  spotifyId: string | null;
  availableProviders: {
    id: ProviderName;
    name: string;
    tagline: string;
    available: boolean;
    synced: boolean;
  }[];
  /**
   * Provider failures surfaced only when no lyrics were found.
   * Individual source misses while another source succeeds are expected.
   */
  providerErrors: ProviderErrorInfo[];
};

function parseAttribution(
  raw: string | null | undefined,
): LyricsAttribution | null {
  if (!raw) return null;
  try {
    return JSON.parse(raw) as LyricsAttribution;
  } catch {
    return null;
  }
}

async function resolveVideoId(
  meta: SongMetadata,
  slugPlatform: string,
  slugId: string,
): Promise<string | null> {
  if (meta.videoId) return meta.videoId;
  if (slugPlatform === "youtube") return slugId;
  if (meta.platform === "youtube") return meta.platformId;

  const hints = { title: meta.title, artist: meta.artist };
  const langPref = detectLanguagePreference(meta.title, meta.artist);
  const search = await searchYouTubeFirst(
    `${meta.artist} ${meta.title}`,
    hints,
    langPref,
  );
  if (!search) return null;

  if (
    isObviousMismatch(hints, { title: search.title, artist: search.artist })
  ) {
    return null;
  }

  return search.videoId ?? search.platformId ?? null;
}

function toSongPageData(
  cached: CachedSong,
  platformLinks: PlatformLink[],
  availableProviders: SongPageData["availableProviders"],
  providerErrors: ProviderErrorInfo[] = [],
): SongPageData {
  const lyrics = cached.lyrics ?? "";
  const hasLyrics = Boolean(lyrics.trim()) || Boolean(cached.synced_lines);
  return {
    slug: cached.slug,
    title: cached.title,
    artist: cached.artist,
    album: cached.album,
    albumArt: cached.album_art,
    duration: cached.duration,
    lyrics,
    syncedLines: cached.synced_lines ? JSON.parse(cached.synced_lines) : null,
    lyricsProvider: cached.lyrics_provider,
    lyricsProviderName: getProviderCodename(cached.lyrics_provider),
    lyricsAttribution: parseAttribution(cached.lyrics_attribution),
    isSynced: cached.is_synced === 1,
    platformLinks: platformLinks.filter(
      (link) =>
        link.platform !== "source" &&
        link.name !== "Open link" &&
        Boolean(link.trackTitle?.trim()),
    ),
    sourceUrl: cached.source_url,
    platform: cached.platform,
    videoId: cached.video_id,
    spotifyId: cached.spotify_id,
    availableProviders,
    // Partial provider failures are expected when another source worked.
    providerErrors: hasLyrics ? [] : providerErrors,
  };
}

async function listAvailableProviders(
  meta: SongMetadata,
): Promise<{
  availableProviders: SongPageData["availableProviders"];
  errors: ProviderErrorInfo[];
}> {
  const sweep = await fetchAllLyricsProviders(meta);
  const availableIds = new Set(
    sweep.results.filter(Boolean).map((r) => r!.provider),
  );
  const syncedIds = new Set(
    sweep.results.filter((r) => r?.synced).map((r) => r!.provider),
  );

  return {
    availableProviders: getActiveProviders().map((p) => ({
      ...p,
      available: availableIds.has(p.id),
      synced: syncedIds.has(p.id),
    })),
    errors: sweep.errors,
  };
}

function parseCachedProviders(
  cached: CachedSong,
): SongPageData["availableProviders"] | null {
  if (!cached.available_providers) return null;
  try {
    const parsed = JSON.parse(cached.available_providers) as Array<{
      id: ProviderName;
      name: string;
      tagline: string;
      available: boolean;
      synced?: boolean;
    }>;
    const activeIds = new Set(getActiveProviders().map((p) => p.id));
    return parsed
      .filter((p) => activeIds.has(p.id))
      .map((p) => ({
        ...p,
        synced:
          Boolean(p.synced) ||
          (p.id === cached.lyrics_provider && cached.is_synced === 1),
      }));
  } catch {
    return null;
  }
}

export async function resolveInput(
  input: string,
): Promise<{ slug: string; metadata: SongMetadata } | null> {
  let metadata: SongMetadata | null = null;
  let slugPlatform: string | null = null;
  let slugId: string | null = null;

  if (isLikelyUrl(input)) {
    const parsed = parseMusicUrl(input);
    if (!parsed) return null;
    slugPlatform = parsed.platform;
    slugId = parsed.id;
    metadata = await resolveMetadata(parsed);
  } else {
    metadata = await searchMetadata(input.trim());
    if (metadata) {
      slugPlatform = metadata.platform;
      slugId = metadata.platformId;
    }
  }

  if (!metadata || !slugPlatform || !slugId) return null;

  const slug = encodeSlug(slugPlatform, slugId);
  return { slug, metadata };
}

export async function getSongPageData(
  slug: string,
  onProgress?: ProgressReporter,
): Promise<SongPageData | null> {
  // Cache lookup is silent — clients show a spinner until miss or done.
  const cached = getCachedSong(slug);
  if (cached) {
    const platformLinks = cached.platform_links
      ? JSON.parse(cached.platform_links)
      : buildPlatformLinks({
          platform: cached.platform,
          platformId: cached.platform_id,
          sourceUrl: cached.source_url,
          title: cached.title,
          artist: cached.artist,
          duration: cached.duration,
          videoId: cached.video_id ?? undefined,
          spotifyId: cached.spotify_id ?? undefined,
        });

    const meta: SongMetadata = {
      platform: cached.platform,
      platformId: cached.platform_id,
      sourceUrl: cached.source_url,
      title: cached.title,
      artist: cached.artist,
      album: cached.album ?? undefined,
      duration: cached.duration,
      videoId: cached.video_id ?? undefined,
      spotifyId: cached.spotify_id ?? undefined,
    };

    const cachedProviders = parseCachedProviders(cached);
    if (cachedProviders) {
      return toSongPageData(cached, platformLinks, cachedProviders, []);
    }
    const listed = await listAvailableProviders(meta);
    // Cached lyrics already exist — provider misses during availability probe are expected.
    const surfaceErrors = cached.lyrics ? [] : listed.errors;
    return toSongPageData(
      cached,
      platformLinks,
      listed.availableProviders,
      surfaceErrors,
    );
  }

  const decoded = decodeSlug(slug);
  if (!decoded) return null;

  const sourceUrl = buildSourceUrl(decoded.platform, decoded.id);
  onProgress?.({
    stage: "metadata",
    message: `Fetching track info from ${PLATFORM_LABELS[decoded.platform] ?? decoded.platform}…`,
    stageIndex: 0,
  });

  const metadata = await resolveMetadata({
    platform: decoded.platform as import("./slug").Platform,
    id: decoded.id,
    url: sourceUrl,
  });

  if (!metadata) return null;
  return buildAndCacheSong(slug, metadata, decoded.platform, decoded.id, undefined, onProgress);
}

export async function buildAndCacheSong(
  slug: string,
  rawMetadata: SongMetadata,
  slugPlatform?: string,
  slugId?: string,
  preferredProvider?: ProviderName,
  onProgress?: ProgressReporter,
): Promise<SongPageData> {
  const platform = slugPlatform ?? rawMetadata.platform;
  const id = slugId ?? rawMetadata.platformId;

  onProgress?.({
    stage: "metadata",
    message: "Resolving track metadata…",
    stageIndex: 0,
  });

  const { metadata, spotifyScore, original } =
    await enrichMetadataWithSpotify(rawMetadata);
  const truthThreshold = getSpotifyTruthThreshold();

  const needsVideoLookup =
    !metadata.videoId && platform !== "youtube" && metadata.platform !== "youtube";

  if (needsVideoLookup) {
    onProgress?.({
      stage: "video",
      message: "Finding YouTube video for synced playback…",
      stageIndex: 1,
    });
  }

  const videoId = await resolveVideoId(metadata, platform, id);
  const metaWithIds: SongMetadata = {
    ...metadata,
    videoId: videoId ?? metadata.videoId,
    spotifyId:
      metadata.spotifyId ??
      (metadata.platform === "spotify" ? metadata.platformId : metadata.spotifyId),
  };

  const platformLinks = await buildPlatformLinksAsync(metaWithIds, {
    title: original.title,
    artist: original.artist,
  });

  const lyricsBase =
    spotifyScore !== null && spotifyScore >= truthThreshold
      ? metadata
      : original;
  const lyricsMeta: SongMetadata = {
    ...lyricsBase,
    videoId: metaWithIds.videoId,
    spotifyId: metaWithIds.spotifyId,
    album: metaWithIds.album,
    albumArt: metaWithIds.albumArt,
    duration: metaWithIds.duration,
  };

  onProgress?.({
    stage: "lyrics",
    message: preferredProvider
      ? `Fetching lyrics from ${getProviderCodename(preferredProvider) ?? preferredProvider}…`
      : "Searching lyrics…",
    stageIndex: 2,
  });

  const providerErrors: ProviderErrorInfo[] = [];
  let lyricsResult = null as Awaited<
    ReturnType<typeof fetchAllLyrics>
  >["best"];
  let sweepResults: Awaited<ReturnType<typeof fetchAllLyrics>>["results"] | null =
    null;

  if (preferredProvider) {
    const preferred = await fetchLyricsFromProvider(
      preferredProvider,
      lyricsMeta,
    );
    if (preferred.error) providerErrors.push(preferred.error);
    lyricsResult = preferred.result;
    if (!lyricsResult) {
      onProgress?.({
        stage: "lyrics",
        message: preferred.error
          ? `${getProviderCodename(preferredProvider) ?? preferredProvider} failed — trying all providers…`
          : "Primary source empty — trying all providers…",
        stageIndex: 2,
      });
      const sweep = await fetchAllLyrics(lyricsMeta);
      providerErrors.push(...sweep.errors);
      lyricsResult = sweep.best;
      sweepResults = sweep.results;
    }
  } else {
    const sweep = await fetchAllLyrics(lyricsMeta);
    providerErrors.push(...sweep.errors);
    lyricsResult = sweep.best;
    sweepResults = sweep.results;
  }

  onProgress?.({
    stage: "providers",
    message: lyricsResult
      ? `Selected ${getProviderCodename(lyricsResult.provider) ?? lyricsResult.provider} · checking other sources…`
      : providerErrors.length
        ? `No lyrics found · ${providerErrors[0].message}`
        : "No lyrics found · checking available sources…",
    stageIndex: 3,
  });

  let availableProviders: SongPageData["availableProviders"];
  if (sweepResults) {
    const availableIds = new Set(
      sweepResults.filter(Boolean).map((r) => r!.provider),
    );
    const syncedIds = new Set(
      sweepResults.filter((r) => r?.synced).map((r) => r!.provider),
    );
    availableProviders = getActiveProviders().map((p) => ({
      ...p,
      available: availableIds.has(p.id),
      synced: syncedIds.has(p.id),
    }));
  } else {
    const listed = await listAvailableProviders(metaWithIds);
    availableProviders = listed.availableProviders;
    for (const err of listed.errors) {
      if (
        !providerErrors.some(
          (e) => e.provider === err.provider && e.message === err.message,
        )
      ) {
        providerErrors.push(err);
      }
    }
  }

  const syncedLines = lyricsResult?.lines ?? null;
  const lyrics =
    lyricsResult?.lyrics ??
    (syncedLines ? linesToPlainText(syncedLines) : "") ??
    "";

  // Individual provider misses are expected when another source wins.
  // Only surface errors when nothing usable was found.
  const surfaceErrors = lyrics ? [] : providerErrors;

  onProgress?.({
    stage: "save",
    message: "Saving to cache…",
    stageIndex: 4,
  });

  cacheSong({
    slug,
    platform,
    platform_id: id,
    source_url: metadata.sourceUrl,
    title: metaWithIds.title,
    artist: metaWithIds.artist,
    album: metaWithIds.album ?? null,
    album_art: metaWithIds.albumArt ?? null,
    duration: metaWithIds.duration,
    lyrics: lyrics || null,
    synced_lines: syncedLines ? JSON.stringify(syncedLines) : null,
    lyrics_provider: lyricsResult?.provider ?? null,
    lyrics_attribution: lyricsResult?.attribution
      ? JSON.stringify(lyricsResult.attribution)
      : null,
    is_synced: lyricsResult?.synced ? 1 : 0,
    platform_links: JSON.stringify(platformLinks),
    video_id: metaWithIds.videoId ?? null,
    spotify_id: metaWithIds.spotifyId ?? null,
    available_providers: JSON.stringify(availableProviders),
  });

  const cached = getCachedSong(slug)!;
  return toSongPageData(
    cached,
    platformLinks,
    availableProviders,
    surfaceErrors,
  );
}

export async function refreshSongLyrics(
  slug: string,
  provider?: ProviderName,
  onProgress?: ProgressReporter,
): Promise<SongPageData | null> {
  const decoded = decodeSlug(slug);
  if (!decoded) return null;

  const cached = getCachedSong(slug);
  const sourceUrl = cached?.source_url ?? buildSourceUrl(decoded.platform, decoded.id);

  let metadata: SongMetadata | null = null;
  if (cached) {
    metadata = {
      platform: decoded.platform,
      platformId: decoded.id,
      sourceUrl,
      title: cached.title,
      artist: cached.artist,
      album: cached.album ?? undefined,
      albumArt: cached.album_art ?? undefined,
      duration: cached.duration,
      videoId: cached.video_id ?? undefined,
      spotifyId: cached.spotify_id ?? undefined,
    };
  } else {
    metadata = await resolveMetadata({
      platform: decoded.platform as import("./slug").Platform,
      id: decoded.id,
      url: sourceUrl,
    });
  }

  if (!metadata) return null;
  return buildAndCacheSong(
    slug,
    metadata,
    decoded.platform,
    decoded.id,
    provider,
    onProgress,
  );
}

export { SONG_LOAD_STAGES };
export type { LoadStage, ProgressReporter };

export { deleteCachedSong };

export async function resolveAndBuild(
  input: string,
): Promise<SongPageData | null> {
  const resolved = await resolveInput(input);
  if (!resolved) return null;
  const decoded = decodeSlug(resolved.slug);
  return buildAndCacheSong(
    resolved.slug,
    resolved.metadata,
    decoded?.platform,
    decoded?.id,
  );
}
