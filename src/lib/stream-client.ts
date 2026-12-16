"use client";

import type { StreamEvent } from "@/lib/progress";
import type { SongPageData } from "@/lib/songs";

export async function consumeSongStream(
  url: string,
  onProgress: (message: string, stageIndex: number) => void,
  init?: RequestInit,
): Promise<SongPageData> {
  const res = await fetch(url, init);
  if (!res.ok || !res.body) {
    const data = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(data.error ?? "Failed to load song");
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let song: SongPageData | null = null;

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;

    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split("\n");
    buffer = lines.pop() ?? "";

    for (const line of lines) {
      if (!line.trim()) continue;
      const event = JSON.parse(line) as StreamEvent;

      if (event.type === "progress") {
        onProgress(event.message, event.stageIndex);
      } else if (event.type === "done") {
        song = event.song as SongPageData;
      } else if (event.type === "error") {
        throw new Error(event.message);
      }
    }
  }

  if (!song) throw new Error("No song data received");
  return song;
}
