import { NextResponse } from "next/server";
import { guardApiRequest } from "@/lib/admin/guard";

/** Scaffold for future social share image generation */
export async function POST(request: Request) {
  const guard = await guardApiRequest(request);
  if (!guard.ok) return guard.response;

  const body = (await request.json()) as { slug?: string; template?: string };

  if (!body.slug) {
    return NextResponse.json({ error: "slug required" }, { status: 400 });
  }

  return NextResponse.json({
    status: "not_implemented",
    message: "Share image generation coming soon",
    slug: body.slug,
    template: body.template ?? "default",
  });
}
