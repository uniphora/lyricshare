import { fetchAppleLyrics } from "../src/lib/lyrics/apple.ts";
import { fetchMegalobizLyrics } from "../src/lib/lyrics/megalobiz.ts";

const trackId = "1468058171";

const appleResult = await fetchAppleLyrics({
  title: "Cruel Summer",
  artist: "Taylor Swift",
  album: "",
  songDuration: 200,
  platformId: trackId,
});
console.log("fetchAppleLyrics", appleResult ? "OK" : "FAIL");

const megaResult = await fetchMegalobizLyrics({
  title: "Cruel Summer",
  artist: "Taylor Swift",
  album: "",
  songDuration: 200,
});
console.log("fetchMegalobizLyrics", megaResult ? "OK" : "FAIL");

try {
  const res = await fetch(
    "https://www.megalobiz.com/search/all?qry=Taylor+Swift+Cruel+Summer",
    {
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36",
      },
      signal: AbortSignal.timeout(10_000),
    },
  );
  console.log("megalobiz_http", res.status, "bytes", (await res.text()).length);
} catch (e) {
  console.log("megalobiz_http", "ERR", e.message);
}
