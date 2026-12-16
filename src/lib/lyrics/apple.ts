import type { LyricsResult, SearchSongInfo } from "../types";
import { parseTtmlToLines, ttmlToPlain } from "./ttml";

let ampToken: { token: string; expires: number } | null = null;

const APPLE_ORIGINS = [
  "https://beta.music.apple.com/",
  "https://music.apple.com/us/browse",
];

const STOREFRONTS = ["us", "gb", "ca", "au"];

async function getAppleAmpToken(): Promise<string | null> {
  if (ampToken && ampToken.expires > Date.now()) return ampToken.token;

  try {
    let token: string | null = null;

    for (const origin of APPLE_ORIGINS) {
      const res = await fetch(origin, {
        headers: {
          "User-Agent":
            "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
        },
        next: { revalidate: 3600 },
      });
      if (!res.ok) continue;

      const html = await res.text();
      const base = new URL(origin).origin;
      const assetNames = [
        ...new Set(
          [...html.matchAll(/\/assets\/((?:index(?:-legacy)?)~[a-f0-9]+\.js)/g)].map(
            (m) => m[1],
          ),
        ),
      ];
      if (!assetNames.length) continue;

      for (const asset of assetNames) {
        const jsRes = await fetch(`${base}/assets/${asset}`, {
          headers: {
            "User-Agent":
              "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36",
          },
          next: { revalidate: 3600 },
        });
        if (!jsRes.ok) continue;

        const js = await jsRes.text();
        token = js.match(
          /(eyJ[a-zA-Z0-9_-]+\.[a-zA-Z0-9_-]+\.[a-zA-Z0-9_-]+)/,
        )?.[1] ?? null;
        if (token) break;
      }

      if (token) break;
    }

    if (!token) return null;

    ampToken = { token, expires: Date.now() + 3_600_000 };
    return token;
  } catch {
    return null;
  }
}

async function searchAppleTrackId(
  title: string,
  artist: string,
): Promise<string | null> {
  const params = new URLSearchParams({
    term: `${title} ${artist}`,
    media: "music",
    entity: "song",
    limit: "1",
  });
  const res = await fetch(`https://itunes.apple.com/search?${params}`);
  if (!res.ok) return null;

  const data = (await res.json()) as {
    results?: { trackId: number }[];
  };
  const id = data.results?.[0]?.trackId;
  return id ? String(id) : null;
}

function extractTtml(
  data: { data?: { attributes?: Record<string, string> }[] },
): string | null {
  const attrs = data.data?.[0]?.attributes;
  if (!attrs) return null;
  return attrs.ttml ?? attrs.ttmlLocalizations ?? null;
}

async function fetchTtmlFromAmp(
  token: string,
  storefront: string,
  trackId: string,
): Promise<string | null> {
  const headers = {
    Authorization: `Bearer ${token}`,
    Origin: "https://music.apple.com",
    Referer: "https://music.apple.com/",
    "User-Agent":
      "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36",
  };

  for (const path of ["syllable-lyrics", "lyrics"]) {
    const res = await fetch(
      `https://amp-api.music.apple.com/v1/catalog/${storefront}/songs/${trackId}/${path}`,
      { headers },
    );
    if (!res.ok) continue;

    const data = (await res.json()) as {
      data?: { attributes?: Record<string, string> }[];
    };
    const ttml = extractTtml(data);
    if (ttml) return ttml;
  }

  return null;
}

async function fetchAppleAmpLyrics(
  info: SearchSongInfo,
): Promise<LyricsResult | null> {
  const token = await getAppleAmpToken();
  if (!token) return null;

  const trackId =
    info.platformId && /^\d+$/.test(info.platformId)
      ? info.platformId
      : await searchAppleTrackId(info.title, info.artist);
  if (!trackId) return null;

  try {
    for (const storefront of STOREFRONTS) {
      const ttml = await fetchTtmlFromAmp(token, storefront, trackId);
      if (!ttml) continue;

      const lines = parseTtmlToLines(ttml);
      const plain = ttmlToPlain(ttml);

      if (!lines.length && !plain) continue;

      return {
        provider: "apple",
        lyrics: plain,
        lines: lines.length ? lines : undefined,
        synced: lines.length > 0,
      };
    }

    return null;
  } catch {
    return null;
  }
}

export async function fetchAppleLyrics(
  info: SearchSongInfo,
): Promise<LyricsResult | null> {
  return fetchAppleAmpLyrics(info);
}
