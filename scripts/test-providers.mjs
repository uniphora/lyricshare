import { fetchAppleLyrics } from "../src/lib/lyrics/apple.ts";
import { fetchBetterLyrics } from "../src/lib/lyrics/betterlyrics.ts";
import { fetchYTMusicLyrics } from "../src/lib/lyrics/youtube.ts";
import { fetchGeniusLyrics } from "../src/lib/lyrics/genius.ts";
import { fetchLRCLibLyrics } from "../src/lib/lyrics/lrclib.ts";
import { fetchLyricsOvh } from "../src/lib/lyrics/lyricsovh.ts";
import { fetchMegalobizLyrics } from "../src/lib/lyrics/megalobiz.ts";
import { fetchUnisonLyrics } from "../src/lib/lyrics/unison.ts";

const info = {
  title: "Blinding Lights",
  artist: "The Weeknd",
  album: "After Hours",
  songDuration: 200,
  videoId: "J7p4bzqLvCw",
  platformId: "1499517309",
  spotifyId: "0VjIjW4GlUZAMYd2vXMi3b",
};

const tests = [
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
    const r = await fn(info);
    console.log(
      `${name}:`,
      r
        ? `${r.provider} synced=${r.synced} chars=${r.lyrics?.length ?? 0} lines=${r.lines?.length ?? 0}`
        : "NULL",
    );
  } catch (e) {
    console.log(`${name}: ERROR`, e.message);
  }
}
