import { fetchAppleLyrics } from "../src/lib/lyrics/apple.ts";
import { fetchYTMusicLyrics } from "../src/lib/lyrics/youtube.ts";
import { fetchMegalobizLyrics } from "../src/lib/lyrics/megalobiz.ts";
import {
  fetchMusicLyricsByTrackId,
  getLyricsBrowseId,
  resolveMusicTrackId,
} from "../src/lib/youtube/music-api.ts";

const info = {
  title: "Blinding Lights",
  artist: "The Weeknd",
  album: "After Hours",
  songDuration: 200,
  videoId: "J7p4bzqLvCw",
  platformId: "1499517309",
};

console.log("=== YouTube debug ===");
const trackId = await resolveMusicTrackId(
  info.videoId,
  info.title,
  info.artist,
);
console.log("trackId", trackId);
const browseId = await getLyricsBrowseId(trackId);
console.log("browseId", browseId);
const ytLyrics = await fetchMusicLyricsByTrackId(trackId);
console.log(
  "fetchMusicLyricsByTrackId",
  ytLyrics
    ? `plain=${ytLyrics.plain?.length ?? 0} lines=${ytLyrics.lines?.length ?? 0}`
    : "NULL",
);
const youtube = await fetchYTMusicLyrics(info);
console.log("fetchYTMusicLyrics", youtube ? "OK" : "NULL");

console.log("\n=== Apple debug ===");
const beta = await fetch("https://beta.music.apple.com/", {
  headers: { "User-Agent": "Mozilla/5.0" },
});
const html = await beta.text();
const assets = [
  ...new Set(
    [...html.matchAll(/\/assets\/((?:index(?:-legacy)?)~[a-f0-9]+\.js)/g)].map(
      (m) => m[1],
    ),
  ),
];
console.log("beta assets", assets.length);
let tokenFound = false;
for (const asset of assets) {
  const jsRes = await fetch(`https://beta.music.apple.com/assets/${asset}`, {
    headers: { "User-Agent": "Mozilla/5.0" },
  });
  const js = await jsRes.text();
  tokenFound = /eyJ[a-zA-Z0-9_-]+\.[a-zA-Z0-9_-]+\.[a-zA-Z0-9_-]+/.test(js);
  if (tokenFound) {
    console.log("token asset", asset);
    break;
  }
}
console.log("token found", tokenFound);

const mega = await fetchMegalobizLyrics(info);
console.log("megalobiz", mega ? "OK" : "NULL");
const apple = await fetchAppleLyrics(info);
console.log("fetchAppleLyrics", apple ? `synced=${apple.synced}` : "NULL");
