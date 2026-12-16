import type { LyricsResult, SearchSongInfo } from "../types";

const preloadedStateRegex = /__PRELOADED_STATE__ = JSON\.parse\('(.*?)'\);/;
const preloadHtmlRegex = /body":{"html":"(.*?)","children"/;

export async function fetchGeniusLyrics(
  info: SearchSongInfo,
): Promise<LyricsResult | null> {
  try {
    const query = new URLSearchParams({
      q: `${info.artist} ${info.title}`,
      page: "1",
      per_page: "10",
    });

    const searchRes = await fetch(
      `https://genius.com/api/search/song?${query}`,
      {
        headers: {
          "User-Agent":
            "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36",
        },
      },
    );
    if (!searchRes.ok) return null;

    const searchData = (await searchRes.json()) as {
      response: {
        sections: {
          hits: {
            result: {
              title: string;
              path: string;
              primary_artist: { name: string; url: string };
            };
          }[];
        }[];
      };
    };

    const hits = searchData.response.sections[0]?.hits ?? [];
    hits.sort((a, b) => {
      const score = (r: typeof a.result) =>
        (r.title.toLowerCase() === info.title.toLowerCase() ? 1 : 0) +
        (r.primary_artist.name
          .toLowerCase()
          .includes(info.artist.toLowerCase())
          ? 1
          : 0);
      return score(b.result) - score(a.result);
    });

    const hit = hits[0];
    if (
      !hit ||
      hit.result.primary_artist.url === "https://genius.com/artists/Deleted-artist"
    ) {
      return null;
    }

    const pageRes = await fetch(`https://genius.com${hit.result.path}`, {
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36",
      },
    });
    if (!pageRes.ok) return null;
    const html = await pageRes.text();

    const scriptMatch = html.match(
      /<script[^>]*>([\s\S]*?window\.__PRELOADED_STATE__[\s\S]*?)<\/script>/,
    );
    const scriptContent = scriptMatch?.[1] ?? "";
    const preloadedState = scriptContent
      .match(preloadedStateRegex)?.[1]
      ?.replace(/\\"/g, '"');

    const lyricsHtml = preloadedState
      ?.match(preloadHtmlRegex)?.[1]
      ?.replace(/\\\//g, "/")
      ?.replace(/\\\\/g, "\\")
      ?.replace(/\\n/g, "\n")
      ?.replace(/\\'/g, "'")
      ?.replace(/\\"/g, '"');

    if (!lyricsHtml) return null;

    const text = lyricsHtml
      .replace(/<br\s*\/?>/gi, "\n")
      .replace(/<[^>]+>/g, "")
      .replace(/&amp;/g, "&")
      .replace(/&lt;/g, "<")
      .replace(/&gt;/g, ">")
      .trim();

    if (text.toLowerCase().replace(/[[\]]/g, "") === "instrumental") {
      return null;
    }

    return { provider: "genius", lyrics: text, synced: false };
  } catch {
    return null;
  }
}
