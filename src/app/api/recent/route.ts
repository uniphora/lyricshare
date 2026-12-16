import { NextResponse } from "next/server";
import { guardApiRequest } from "@/lib/admin/guard";
import { getRecentSongs } from "@/lib/db";
import { slugToSegments, songPagePath } from "@/lib/slug";

export async function GET(request: Request) {
  const guard = await guardApiRequest(request);
  if (!guard.ok) return guard.response;

  const songs = getRecentSongs(3).map((s) => {
    const segments = slugToSegments(s.slug);
    return {
      slug: s.slug,
      platform: segments?.platform ?? null,
      id: segments?.id ?? null,
      path: segments ? songPagePath(segments.platform, segments.id) : `/s/${s.slug}`,
      title: s.title,
      artist: s.artist,
      albumArt: s.album_art,
    };
  });
  return NextResponse.json({ songs });
}
