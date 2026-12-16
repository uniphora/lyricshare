import { NextResponse } from "next/server";
import { guardApiRequest } from "@/lib/admin/guard";
import { searchYouTube } from "@/lib/metadata";

export async function GET(request: Request) {
  const guard = await guardApiRequest(request);
  if (!guard.ok) return guard.response;

  const q = new URL(request.url).searchParams.get("q")?.trim();
  if (!q) {
    return NextResponse.json({ error: "Query required" }, { status: 400 });
  }

  try {
    const results = await searchYouTube(q);
    return NextResponse.json({
      results: results.map((r) => ({
        title: r.title,
        artist: r.artist,
        albumArt: r.albumArt,
        url: r.sourceUrl,
        duration: r.duration,
      })),
    });
  } catch (error) {
    console.error("search error", error);
    return NextResponse.json({ error: "Search failed" }, { status: 500 });
  }
}
