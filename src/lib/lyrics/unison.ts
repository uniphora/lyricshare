import { parseLrc } from "../lrc";
import type { LyricsResult, SearchSongInfo } from "../types";
import { ProviderError } from "./errors";
import { parseTtmlToLines, ttmlToPlain } from "./ttml";

type UnisonPayload = {
  success?: boolean;
  data?: {
    lyrics?: string;
    format?: "ttml" | "lrc" | "plain" | string;
    syncType?: string;
    videoId?: string;
    submitter?: {
      displayName?: string;
      keyId?: string;
    };
  };
  error?: string;
  hint?: string;
};

function toResult(
  data: NonNullable<UnisonPayload["data"]>,
): LyricsResult | null {
  const raw = data.lyrics?.trim();
  if (!raw) return null;

  const format = (data.format ?? "plain").toLowerCase();
  let lines = undefined as LyricsResult["lines"];
  let lyrics = raw;
  let synced = false;

  if (format === "ttml") {
    lines = parseTtmlToLines(raw);
    lyrics = ttmlToPlain(raw) || lyrics;
    synced = Boolean(lines?.length);
  } else if (format === "lrc") {
    lines = parseLrc(raw).lines;
    lyrics = lines.map((l) => l.text).filter(Boolean).join("\n") || raw;
    synced = Boolean(lines?.length);
  } else {
    synced = false;
  }

  if (!lyrics && !lines?.length) return null;

  const videoId = data.videoId;
  const submitter = data.submitter?.displayName?.trim();
  const submitterKey = data.submitter?.keyId?.trim();

  return {
    provider: "unison",
    lyrics,
    lines,
    synced,
    attribution: {
      sourceName: "Unison",
      sourceUrl: videoId
        ? `https://unison.betterlyrics.org/song/${videoId}`
        : "https://unison.betterlyrics.org",
      submitterName: submitter,
      submitterUrl:
        submitterKey
          ? `https://unison.betterlyrics.org/curator/${submitterKey}`
          : undefined,
    },
  };
}

async function fetchUnison(params: URLSearchParams): Promise<LyricsResult | null> {
  const res = await fetch(
    `https://unison.betterlyrics.org/lyrics?${params}`,
    {
      headers: { "User-Agent": "LShare/1.0 (https://github.com/)" },
      signal: AbortSignal.timeout(12_000),
    },
  );

  if (res.status === 404) return null;
  if (!res.ok) {
    throw new ProviderError(
      "unison",
      `Unison request failed (${res.status})`,
    );
  }

  const body = (await res.json()) as UnisonPayload;
  if (!body.success || !body.data) {
    if (body.error) {
      throw new ProviderError(
        "unison",
        body.hint ? `${body.error}: ${body.hint}` : body.error,
      );
    }
    return null;
  }

  return toResult(body.data);
}

export async function fetchUnisonLyrics(
  info: SearchSongInfo,
): Promise<LyricsResult | null> {
  const attempts: URLSearchParams[] = [];

  if (info.videoId) {
    attempts.push(new URLSearchParams({ v: info.videoId }));
  }
  if (info.spotifyId) {
    attempts.push(new URLSearchParams({ spotify: info.spotifyId }));
  }
  if (info.platformId && /^\d+$/.test(info.platformId)) {
    attempts.push(new URLSearchParams({ apple_music: info.platformId }));
  }

  const songArtist = new URLSearchParams({
    song: info.title,
    artist: info.artist.split(/[,&]/)[0]?.trim() || info.artist,
  });
  if (info.album) songArtist.set("album", info.album);
  if (info.songDuration > 0) {
    songArtist.set("duration", String(Math.round(info.songDuration)));
  }
  attempts.push(songArtist);

  let lastError: Error | null = null;
  for (const params of attempts) {
    try {
      const result = await fetchUnison(params);
      if (result) return result;
    } catch (error) {
      lastError = error instanceof Error ? error : new Error(String(error));
    }
  }

  if (lastError) throw lastError;
  return null;
}
