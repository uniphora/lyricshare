import type { SyncedLine } from "../lrc";
import { getInnertube } from "./client";

const YTM_API = "https://music.youtube.com/youtubei/v1";
const YTM_PROXY = "https://ytmbrowseproxy.zvz.be/";

const YTM_WEB_CLIENT = {
  clientName: "67",
  clientVersion: "1.20241118.01.00",
  hl: "en",
  gl: "US",
  experimentIds: [] as string[],
  experimentsToken: "",
  browserName: "Chrome",
  browserVersion: "120.0.0.0",
  osName: "Macintosh",
  osVersion: "10_15_7",
  platform: "DESKTOP",
};

const YTM_LEGACY_CLIENT = {
  clientName: "26",
  clientVersion: "7.01.05",
};

type TimedLine = {
  lyricLine: string;
  cueRange?: {
    startTimeMilliseconds: string;
    endTimeMilliseconds: string;
  };
};

function millisToTime(millis: number): string {
  const minutes = Math.floor(millis / 60000);
  const seconds = Math.floor((millis - minutes * 60 * 1000) / 1000);
  const remaining = (millis - minutes * 60 * 1000 - seconds * 1000) / 10;
  return `${minutes.toString().padStart(2, "0")}:${seconds
    .toString()
    .padStart(2, "0")}.${remaining.toString().padStart(2, "0")}`;
}

async function postYtm<T>(
  endpoint: "next" | "browse",
  body: Record<string, unknown>,
): Promise<T | null> {
  try {
    const res = await fetch(`${YTM_API}/${endpoint}?prettyPrint=false`, {
      method: "POST",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
        "User-Agent":
          "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36",
      },
      body: JSON.stringify({
        ...body,
        context: { client: YTM_WEB_CLIENT },
      }),
    });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

export async function getLyricsBrowseId(videoId: string): Promise<string | null> {
  type NextResponse = {
    contents?: {
      singleColumnMusicWatchNextResultsRenderer?: {
        tabbedRenderer?: {
          watchNextTabbedResultsRenderer?: {
            tabs?: {
              tabRenderer?: {
                endpoint?: {
                  browseEndpoint?: {
                    browseId?: string;
                    browseEndpointContextSupportedConfigs?: {
                      browseEndpointContextMusicConfig?: {
                        pageType?: string;
                      };
                    };
                  };
                };
              };
            }[];
          };
        };
      };
    };
  };

  const data = await postYtm<NextResponse>("next", { videoId });
  const tabs =
    data?.contents?.singleColumnMusicWatchNextResultsRenderer?.tabbedRenderer
      ?.watchNextTabbedResultsRenderer?.tabs ?? [];

  const lyricsTab = tabs.find((tab) => {
    const pageType =
      tab.tabRenderer?.endpoint?.browseEndpoint
        ?.browseEndpointContextSupportedConfigs
        ?.browseEndpointContextMusicConfig?.pageType;
    return pageType === "MUSIC_PAGE_TYPE_TRACK_LYRICS";
  });

  return lyricsTab?.tabRenderer?.endpoint?.browseEndpoint?.browseId ?? null;
}

function parseBrowseContents(contents: Record<string, unknown>): {
  lines?: SyncedLine[];
  plain?: string;
} {
  const syncedLines = (
    contents as {
      elementRenderer?: {
        newElement?: {
          type?: {
            componentType?: {
              model?: {
                timedLyricsModel?: {
                  lyricsData?: { timedLyricsData?: TimedLine[] };
                };
              };
            };
          };
        };
      };
    }
  ).elementRenderer?.newElement?.type?.componentType?.model?.timedLyricsModel
    ?.lyricsData?.timedLyricsData;

  let lines: SyncedLine[] | undefined;
  let plain: string | undefined;

  if (syncedLines?.length && syncedLines[0]?.cueRange) {
    lines = syncedLines.map((it) => ({
      time: millisToTime(parseInt(it.cueRange!.startTimeMilliseconds)),
      timeInMs: parseInt(it.cueRange!.startTimeMilliseconds),
      duration:
        parseInt(it.cueRange!.endTimeMilliseconds) -
        parseInt(it.cueRange!.startTimeMilliseconds),
      text: it.lyricLine.trim() === "♪" ? "" : it.lyricLine.trim(),
    }));
    if (lines[0]?.timeInMs > 300) {
      lines.unshift({ time: "00:00.00", timeInMs: 0, duration: 0, text: "" });
    }
  } else if (syncedLines?.length) {
    plain = syncedLines.map((it) => it.lyricLine).join("\n");
  }

  if (!lines?.length && !plain) {
    const messageRenderer = contents.messageRenderer as
      | { text?: { runs?: { text: string }[] } }
      | undefined;
    plain = messageRenderer?.text?.runs?.map((r) => r.text).join("\n");

    if (!plain) {
      plain = (
        contents.sectionListRenderer as {
          contents?: {
            musicDescriptionShelfRenderer?: {
              description?: { runs?: { text: string }[] };
            };
          }[];
        }
      )?.contents?.[0]?.musicDescriptionShelfRenderer?.description?.runs
        ?.map((r) => r.text)
        .join("\n");
    }
  }

  if (plain === "Lyrics not available") {
    return {};
  }

  return { lines, plain };
}

async function fetchBrowseLyrics(
  browseId: string,
): Promise<{ lines?: SyncedLine[]; plain?: string } | null> {
  type BrowseResponse = { contents?: Record<string, unknown> };

  const direct = await postYtm<BrowseResponse>("browse", { browseId });
  if (direct?.contents) {
    const parsed = parseBrowseContents(direct.contents);
    if (parsed.lines?.length || parsed.plain) return parsed;
  }

  try {
    const res = await fetch(`${YTM_PROXY}browse?prettyPrint=false`, {
      method: "POST",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        browseId,
        context: { client: YTM_LEGACY_CLIENT },
      }),
    });
    if (!res.ok) return null;

    const data = (await res.json()) as BrowseResponse;
    if (!data.contents) return null;
    const parsed = parseBrowseContents(data.contents);
    if (!parsed.lines?.length && !parsed.plain) return null;
    return parsed;
  } catch {
    return null;
  }
}

export async function resolveMusicTrackId(
  videoId: string,
  title: string,
  artist: string,
): Promise<string> {
  const browseId = await getLyricsBrowseId(videoId);
  if (browseId) return videoId;

  try {
    const yt = await getInnertube();
    const results = await yt.music.search(`${title} ${artist}`, {
      type: "song",
    });
    const song = results.songs?.contents?.[0];
    if (song?.id) return song.id;
  } catch {
    // fall through
  }

  return videoId;
}

function extractDescriptionText(
  description: { runs?: { text: string }[] } | string | undefined,
): string | undefined {
  if (!description) return undefined;
  if (typeof description === "string") return description.trim() || undefined;
  const text = description.runs?.map((r) => r.text).join("").trim();
  return text || undefined;
}

export async function fetchMusicLyricsByTrackId(
  trackId: string,
): Promise<{ lines?: SyncedLine[]; plain?: string } | null> {
  const browseId = await getLyricsBrowseId(trackId);
  if (browseId) {
    const synced = await fetchBrowseLyrics(browseId);
    if (synced) return synced;
  }

  try {
    const yt = await getInnertube();
    const info = await yt.music.getInfo(trackId);
    const tab = await info.getLyrics();
    const plain = extractDescriptionText(tab?.description);
    if (plain && plain !== "Lyrics not available") {
      return { plain };
    }
  } catch {
    // fall through
  }

  return null;
}
