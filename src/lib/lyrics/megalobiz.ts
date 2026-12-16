import { parseLrc } from "../lrc";
import type { LyricsResult, SearchSongInfo } from "../types";

function jaroWinkler(s1: string, s2: string): number {
  if (s1 === s2) return 1;
  if (!s1.length || !s2.length) return 0;
  const matchDistance = Math.floor(Math.max(s1.length, s2.length) / 2) - 1;
  const s1Matches = new Array(s1.length).fill(false);
  const s2Matches = new Array(s2.length).fill(false);
  let matches = 0;
  for (let i = 0; i < s1.length; i++) {
    const start = Math.max(0, i - matchDistance);
    const end = Math.min(i + matchDistance + 1, s2.length);
    for (let j = start; j < end; j++) {
      if (s2Matches[j] || s1[i] !== s2[j]) continue;
      s1Matches[i] = s2Matches[j] = true;
      matches++;
      break;
    }
  }
  if (!matches) return 0;
  let t = 0;
  let k = 0;
  for (let i = 0; i < s1.length; i++) {
    if (!s1Matches[i]) continue;
    while (!s2Matches[k]) k++;
    if (s1[i] !== s2[k]) t++;
    k++;
  }
  const jaro =
    (matches / s1.length + matches / s2.length + (matches - t / 2) / matches) /
    3;
  let prefix = 0;
  for (let i = 0; i < Math.min(4, s1.length, s2.length); i++) {
    if (s1[i] === s2[i]) prefix++;
    else break;
  }
  return jaro + prefix * 0.1 * (1 - jaro);
}

function removeNoise(text: string): string {
  return text
    .replace(/\[.*?\]/g, "")
    .replace(/\(.*?\)/g, "")
    .trim()
    .replace(/(^[-•])|([-•]$)/g, "")
    .trim()
    .replace(/\s+by$/, "");
}

type SearchHit = { href: string; duration: number; title: string };

function parseSearchHits(html: string, title: string, duration: number): SearchHit[] {
  const hits: SearchHit[] = [];
  const anchorRegex =
    /<a[^>]*class="[^"]*entity_name[^"]*"[^>]*href="(\/lrc\/maker\/[^"]+)"[^>]*name="([^"]*)"[^>]*title="\[(\d+):(\d+)\.(\d+)\][^"]*"[^>]*>/gi;

  let match: RegExpExecArray | null;
  while ((match = anchorRegex.exec(html))) {
    const [, href, rawName, minutes, seconds, millis] = match;
    let name = removeNoise(rawName);

    const artists = [
      removeNoise(name.match(/\(?[Ff]eat\. (.+)\)?/)?.[1] ?? ""),
      ...(removeNoise(name).match(/(?<artists>.*?) [-•] (?<title>.*)/)?.groups
        ?.artists?.split(/[&,]/)
        ?.map(removeNoise) ?? []),
      ...(removeNoise(name).match(/(?<title>.*) by (?<artists>.*)/)?.groups
        ?.artists?.split(/[&,]/)
        ?.map(removeNoise) ?? []),
    ].filter(Boolean);

    for (const artist of artists) {
      name = removeNoise(name.replace(artist, ""));
    }

    if (jaroWinkler(title.toLowerCase(), name.toLowerCase()) < 0.8) continue;

    hits.push({
      href,
      title: name,
      duration:
        parseInt(minutes) * 60 + parseInt(seconds) + parseInt(millis) / 1000,
    });
  }

  hits.sort(
    (a, b) =>
      Math.abs(a.duration - duration) - Math.abs(b.duration - duration),
  );
  return hits;
}

/** Community synced LRC — used as Bloom fallback when Apple lyrics are unavailable. */
export async function fetchMegalobizLyrics(
  info: SearchSongInfo,
): Promise<LyricsResult | null> {
  try {
    const duration = info.songDuration || 0;
    const query = new URLSearchParams({ qry: `${info.artist} ${info.title}` });
    const res = await fetch(
      `https://www.megalobiz.com/search/all?${query}`,
      {
        headers: {
          Accept: "text/html,application/xhtml+xml",
          "Accept-Language": "en-US,en;q=0.9",
          "User-Agent":
            "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
        },
        signal: AbortSignal.timeout(10_000),
      },
    );
    if (!res.ok) return null;

    const html = await res.text();
    const hits = parseSearchHits(html, info.title, duration);
    const best = hits[0];
    if (!best) return null;
    if (duration > 0 && Math.abs(best.duration - duration) > 20) return null;

    const pageRes = await fetch(`https://www.megalobiz.com${best.href}`, {
      headers: { "User-Agent": "Mozilla/5.0 (compatible; LShare/1.0)" },
    });
    if (!pageRes.ok) return null;

    const pageHtml = await pageRes.text();
    const raw = pageHtml.match(
      /<span id="lrc_[^"]+_lyrics"[^>]*>([\s\S]*?)<\/span>/,
    )?.[1];
    if (!raw) return null;

    const lines = parseLrc(raw).lines;
    if (!lines.length) return null;

    return {
      provider: "megalobiz",
      lyrics: lines.map((l) => l.text).filter(Boolean).join("\n"),
      lines,
      synced: true,
    };
  } catch {
    return null;
  }
}
