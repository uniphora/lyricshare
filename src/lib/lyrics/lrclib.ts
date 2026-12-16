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

type LRCLibItem = {
  trackName: string;
  artistName: string;
  duration: number;
  instrumental: boolean;
  plainLyrics: string;
  syncedLyrics: string;
};

export async function fetchLRCLibLyrics(
  info: SearchSongInfo,
): Promise<LyricsResult | null> {
  try {
    const duration = info.songDuration || 0;
    let query = new URLSearchParams({
      artist_name: info.artist,
      track_name: info.title,
    });
    if (info.album) query.set("album_name", info.album);

    let res = await fetch(`https://lrclib.net/api/search?${query}`);
    if (!res.ok) return null;
    let data = (await res.json()) as LRCLibItem[];

    if (!Array.isArray(data) || !data.length) {
      query = new URLSearchParams({ q: info.alternativeTitle || info.title });
      res = await fetch(`https://lrclib.net/api/search?${query}`);
      if (!res.ok) return null;
      data = (await res.json()) as LRCLibItem[];
    }

    if (!Array.isArray(data) || !data.length) return null;

    const artists = info.artist.split(/[&,]/g).map((s) => s.trim().toLowerCase());
    let filtered = data.filter((item) => {
      if (item.instrumental) return false;
      const itemArtists = item.artistName
        .split(/[&,]/g)
        .map((s) => s.trim().toLowerCase());
      const ratios = artists.flatMap((a) =>
        itemArtists.map((b) => jaroWinkler(a, b)),
      );
      return Math.max(...ratios, 0) > 0.85;
    });

    if (!filtered.length) {
      filtered = data.filter((item) => !item.instrumental);
    }

    if (duration > 0) {
      filtered.sort(
        (a, b) =>
          Math.abs(a.duration - duration) - Math.abs(b.duration - duration),
      );
      const durationMatched = filtered.filter(
        (item) => Math.abs(item.duration - duration) <= 30,
      );
      if (durationMatched.length) filtered = durationMatched;
    }

    const best = filtered[0] ?? data.find((item) => !item.instrumental);
    if (!best) return null;

    const lines = best.syncedLyrics
      ? parseLrc(best.syncedLyrics).lines
      : undefined;

    if (!lines?.length && !best.plainLyrics) return null;

    return {
      provider: "lrclib",
      lyrics: best.plainLyrics,
      lines,
      synced: Boolean(lines?.length),
    };
  } catch {
    return null;
  }
}
