import { NextResponse } from "next/server";
import { guardApiRequest } from "@/lib/admin/guard";
import { resolveInput } from "@/lib/songs";
import { slugToSegments, songPagePath } from "@/lib/slug";

export async function POST(request: Request) {
  const guard = await guardApiRequest(request);
  if (!guard.ok) return guard.response;

  try {
    const { input } = (await request.json()) as { input?: string };
    if (!input?.trim()) {
      return NextResponse.json({ error: "Input required" }, { status: 400 });
    }

    const result = await resolveInput(input.trim());
    if (!result) {
      return NextResponse.json(
        { error: "Could not find that song. Try a direct link or another search." },
        { status: 404 },
      );
    }

    const segments = slugToSegments(result.slug);
    if (!segments) {
      return NextResponse.json({ error: "Invalid slug" }, { status: 500 });
    }

    return NextResponse.json({
      slug: result.slug,
      platform: segments.platform,
      id: segments.id,
      path: songPagePath(segments.platform, segments.id),
    });
  } catch (error) {
    console.error("resolve error", error);
    return NextResponse.json({ error: "Something went wrong" }, { status: 500 });
  }
}
