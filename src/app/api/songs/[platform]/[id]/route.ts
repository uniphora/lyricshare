import { NextResponse } from "next/server";
import { guardApiRequest } from "@/lib/admin/guard";
import { isValidProvider } from "@/lib/lyrics/providers";
import { encodeStreamEvent, SONG_LOAD_STAGES } from "@/lib/progress";
import { deleteCachedSong, getSongPageData, refreshSongLyrics } from "@/lib/songs";
import type { ProviderName } from "@/lib/types";

type RouteParams = { params: Promise<{ platform: string; id: string }> };

function toSlug(platform: string, id: string): string {
  return `${platform}/${id}`;
}

function isStreamRequest(request: Request): boolean {
  const url = new URL(request.url);
  return url.searchParams.get("stream") === "1";
}

function streamSongLoad(
  loader: (onProgress: Parameters<typeof getSongPageData>[1]) => ReturnType<typeof getSongPageData>,
) {
  const stream = new ReadableStream({
    async start(controller) {
      const report = (update: {
        stage: string;
        message: string;
        stageIndex: number;
      }) => {
        controller.enqueue(
          encodeStreamEvent({
            type: "progress",
            stage: update.stage,
            message: update.message,
            stageIndex: update.stageIndex,
            stages: SONG_LOAD_STAGES,
          }),
        );
      };

      try {
        const song = await loader(report);
        if (!song) {
          controller.enqueue(
            encodeStreamEvent({ type: "error", message: "Song not found" }),
          );
        } else {
          controller.enqueue(encodeStreamEvent({ type: "done", song }));
        }
      } catch (error) {
        console.error("song stream error", error);
        const message =
          error instanceof Error && error.message
            ? error.message
            : "Something went wrong";
        controller.enqueue(
          encodeStreamEvent({
            type: "error",
            message,
          }),
        );
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "application/x-ndjson",
      "Cache-Control": "no-cache",
    },
  });
}

export async function GET(request: Request, { params }: RouteParams) {
  const guard = await guardApiRequest(request);
  if (!guard.ok) return guard.response;

  const { platform, id } = await params;
  const slug = toSlug(platform, id);

  if (isStreamRequest(request)) {
    return streamSongLoad((onProgress) => getSongPageData(slug, onProgress));
  }

  try {
    const song = await getSongPageData(slug);
    if (!song) {
      return NextResponse.json({ error: "Song not found" }, { status: 404 });
    }
    return NextResponse.json(song);
  } catch (error) {
    console.error("song fetch error", error);
    return NextResponse.json(
      {
        error:
          error instanceof Error && error.message
            ? error.message
            : "Something went wrong",
      },
      { status: 500 },
    );
  }
}

export async function POST(request: Request, { params }: RouteParams) {
  const guard = await guardApiRequest(request);
  if (!guard.ok) return guard.response;

  const { platform, id } = await params;
  const slug = toSlug(platform, id);

  try {
    const body = (await request.json()) as { provider?: string };
    const provider = body.provider;

    if (provider && !isValidProvider(provider)) {
      return NextResponse.json({ error: "Unknown provider" }, { status: 400 });
    }

    if (isStreamRequest(request)) {
      return streamSongLoad((onProgress) =>
        refreshSongLyrics(slug, provider as ProviderName | undefined, onProgress),
      );
    }

    const song = await refreshSongLyrics(
      slug,
      provider as ProviderName | undefined,
    );
    if (!song) {
      return NextResponse.json({ error: "Song not found" }, { status: 404 });
    }
    return NextResponse.json(song);
  } catch (error) {
    console.error("song refresh error", error);
    return NextResponse.json(
      {
        error:
          error instanceof Error && error.message
            ? error.message
            : "Something went wrong",
      },
      { status: 500 },
    );
  }
}

export async function DELETE(request: Request, { params }: RouteParams) {
  const guard = await guardApiRequest(request);
  if (!guard.ok) return guard.response;

  const { platform, id } = await params;
  const slug = toSlug(platform, id);

  try {
    // Idempotent: already-missing cache is still a successful clear.
    deleteCachedSong(slug);
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("song delete error", error);
    return NextResponse.json(
      {
        error:
          error instanceof Error && error.message
            ? error.message
            : "Could not clear cache",
      },
      { status: 500 },
    );
  }
}
