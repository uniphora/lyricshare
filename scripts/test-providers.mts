import { fetchAppleLyrics } from "../src/lib/lyrics/apple";
import { fetchBetterLyrics } from "../src/lib/lyrics/betterlyrics";
import { fetchGeniusLyrics } from "../src/lib/lyrics/genius";
import { fetchLRCLibLyrics } from "../src/lib/lyrics/lrclib";
import { fetchLyricsOvh } from "../src/lib/lyrics/lyricsovh";
import { fetchMegalobizLyrics } from "../src/lib/lyrics/megalobiz";
import { fetchUnisonLyrics } from "../src/lib/lyrics/unison";
import { fetchYTMusicLyrics } from "../src/lib/lyrics/youtube";

const DEMO = {
  title: "Blinding Lights",
  artist: "The Weeknd",
  album: "After Hours",
  songDuration: 200,
  videoId: "J7p4bzqLvCw",
  platformId: "1499517309",
  spotifyId: "0VjIjW4GlUZAMYd2vXMi3b",
};

const tests: [string, () => Promise<unknown>][] = [
  ["apple", () => fetchAppleLyrics({ ...DEMO, platformId: "1156786545", title: "Style", artist: "Taylor Swift", album: "1989", songDuration: 231 })],
  ["betterlyrics", () => fetchBetterLyrics(DEMO)],
  ["unison", () => fetchUnisonLyrics(DEMO)],
  ["lrclib", () => fetchLRCLibLyrics(DEMO)],
  ["youtube", () => fetchYTMusicLyrics(DEMO)],
  ["megalobiz", () => fetchMegalobizLyrics(DEMO)],
  ["genius", () => fetchGeniusLyrics(DEMO)],
  ["lyricsovh", () => fetchLyricsOvh(DEMO)],
];

console.log("Provider test results:\n");

for (const [name, fn] of tests) {
  try {
    const r = (await fn()) as {
      synced?: boolean;
      lyrics?: string;
      lines?: unknown[];
    } | null;
    console.log(
      name.padEnd(14),
      r
        ? `OK  synced=${String(r.synced).padEnd(5)} chars=${r.lyrics?.length ?? `${r.lines?.length} lines`}`
        : "FAIL",
    );
  } catch (e) {
    console.log(name.padEnd(14), "ERR", (e as Error).message);
  }
}
