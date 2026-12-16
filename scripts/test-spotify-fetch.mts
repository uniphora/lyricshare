import { searchSpotifyTrackWithFallback, searchSpotifyTrack } from "../src/lib/metadata/spotify";
import { buildPlatformLinksAsync } from "../src/lib/platforms/links";
import { scoreTrackMatch, isObviousMismatch } from "../src/lib/metadata/match";

const hints = { title: "Blinding Lights", artist: "The Weeknd" };

console.log("=== Spotify fallback search ===");
const withFallback = await searchSpotifyTrackWithFallback(hints);
console.log(
  "With fallback:",
  withFallback
    ? `${withFallback.title} — ${withFallback.artist} (${withFallback.sourceUrl})`
    : "NOT FOUND",
);

console.log("\n=== Query strategies ===");
for (const q of [`${hints.title} ${hints.artist}`, hints.title]) {
  const r = await searchSpotifyTrack(q, hints);
  const score = r ? scoreTrackMatch(hints, r) : 0;
  const mismatch = r ? isObviousMismatch(hints, r) : true;
  console.log(
    `Query "${q}":`,
    r
      ? `${r.title} — ${r.artist} score=${score.toFixed(2)} mismatch=${mismatch}`
      : "NOT FOUND",
  );
}

console.log("\n=== Platform auto-fetch (Apple-only meta) ===");
const appleMeta = {
  platform: "apple" as const,
  platformId: "1440933007",
  sourceUrl:
    "https://music.apple.com/us/album/style/1440933007?i=1440933007",
  title: "Style",
  artist: "Taylor Swift",
  album: "1989",
  duration: 231,
};
const links = await buildPlatformLinksAsync(appleMeta);
console.log("Links found:");
for (const link of links) {
  console.log(`  ${link.name}: ${link.url}`);
}
const spotify = links.find((l) => l.platform === "spotify");
console.log(
  "Spotify auto-fetch:",
  spotify ? `OK — ${spotify.url}` : "FAILED",
);
