import { fetchAppleLyrics } from "../src/lib/lyrics/apple";
import { fetchBetterLyrics } from "../src/lib/lyrics/betterlyrics";
import { fetchYTMusicLyrics } from "../src/lib/lyrics/youtube";
import { fetchGeniusLyrics } from "../src/lib/lyrics/genius";
import { fetchLRCLibLyrics } from "../src/lib/lyrics/lrclib";
import { fetchLyricsOvh } from "../src/lib/lyrics/lyricsovh";
import { fetchMegalobizLyrics } from "../src/lib/lyrics/megalobiz";
import { fetchUnisonLyrics } from "../src/lib/lyrics/unison";

const info = {
  title: "Blinding Lights",
  artist: "The Weeknd",
  album: "After Hours",
  songDuration: 200,
  videoId: "4NRXx6U8ABQ",
  spotifyId: "0VjIjW4GlUZAMYd2vXMi3b",
};

const tests: [string, (i: typeof info) => Promise<unknown>][] = [
  ["apple", fetchAppleLyrics],
  ["betterlyrics", fetchBetterLyrics],
  ["unison", fetchUnisonLyrics],
  ["lrclib", fetchLRCLibLyrics],
  ["youtube", fetchYTMusicLyrics],
  ["megalobiz", fetchMegalobizLyrics],
  ["genius", fetchGeniusLyrics],
  ["lyricsovh", fetchLyricsOvh],
];

for (const [name, fn] of tests) {
  try {
    const r = await fn(info) as { provider?: string; synced?: boolean; lyrics?: string; lines?: unknown[] } | null;
    console.log(name + ":", r ? `${r.provider} synced=${r.synced} chars=${r.lyrics?.length ?? 0} lines=${r.lines?.length ?? 0}` : "NULL");
  } catch (e) {
    console.log(name + ": ERROR", (e as Error).message);
  }
}
