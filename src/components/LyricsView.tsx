"use client";

import type { SyncedLine } from "@/lib/lrc";
import type { LyricsAttribution } from "@/lib/types";
import { LyricsAttributionLine } from "@/components/LyricsAttribution";
import { SyncedLyricsPlayer } from "@/components/SyncedLyricsPlayer";
import { useMemo, useState } from "react";

const COLLAPSED_LINES = 8;
const COLLAPSED_MAX_HEIGHT = "14rem";

function plainLyricsToLines(lyrics: string): SyncedLine[] {
  return lyrics
    .split("\n")
    .map((text) => text.trimEnd())
    .filter((text) => text.trim().length > 0)
    .map((text) => ({
      time: "00:00:00",
      timeInMs: 0,
      duration: 0,
      text,
    }));
}

type LyricsViewProps = {
  lyrics: string;
  syncedLines: SyncedLine[] | null;
  providerName: string | null;
  attribution?: LyricsAttribution | null;
  isSynced: boolean;
  videoId: string | null;
  title?: string;
  artist?: string;
  onSyncStarted?: (started: boolean) => void;
  startSyncedPlayback?: boolean;
  onSyncedPlaybackStarted?: () => void;
};

export function LyricsView({
  lyrics,
  syncedLines,
  providerName,
  attribution = null,
  isSynced,
  videoId,
  title,
  artist,
  onSyncStarted,
  startSyncedPlayback,
  onSyncedPlaybackStarted,
}: LyricsViewProps) {
  const [expanded, setExpanded] = useState(false);

  const timedSync = Boolean(isSynced && syncedLines?.length);
  const playbackLines = useMemo(() => {
    if (timedSync && syncedLines?.length) return syncedLines;
    if (lyrics.trim()) return plainLyricsToLines(lyrics);
    if (syncedLines?.length) return syncedLines;
    return [];
  }, [timedSync, syncedLines, lyrics]);

  // In-page YouTube playback for both synced and plain lyrics.
  if (videoId && playbackLines.length) {
    return (
      <SyncedLyricsPlayer
        videoId={videoId}
        syncedLines={playbackLines}
        timedSync={timedSync}
        providerName={providerName}
        attribution={attribution}
        title={title}
        artist={artist}
        onSyncStarted={onSyncStarted}
        startSyncedPlayback={startSyncedPlayback}
        onSyncedPlaybackStarted={onSyncedPlaybackStarted}
      />
    );
  }

  const lines =
    syncedLines?.filter((l) => l.text.trim()) ??
    lyrics.split("\n").filter(Boolean);

  if (!lines.length) {
    return null;
  }

  const showCollapsed = !expanded && lines.length > COLLAPSED_LINES;
  const visibleLines = showCollapsed
    ? (lines as string[]).slice(0, COLLAPSED_LINES)
    : lines;

  return (
    <section aria-label="Lyrics">
      {!videoId && (
        <p className="mb-4 text-sm text-[var(--color-muted)]">
          In-page playback unavailable — no YouTube match found for this track.
        </p>
      )}

      <div className="relative">
        <div
          className={`lyric-scroll overflow-x-hidden sm:pr-2 ${
            expanded ? "max-h-[55vh] overflow-y-auto" : "overflow-hidden"
          }`}
          style={showCollapsed ? { maxHeight: COLLAPSED_MAX_HEIGHT } : undefined}
        >
          <div className="space-y-1 font-[family-name:var(--font-display)] text-xl leading-relaxed [overflow-wrap:anywhere] break-words sm:text-2xl sm:leading-loose">
            {Array.isArray(syncedLines) && syncedLines.length
              ? (visibleLines as SyncedLine[])
                  .filter((l) => l.text.trim())
                  .map((line, i) => (
                    <p key={`${line.timeInMs}-${i}`} className="max-w-full text-balance">
                      {line.text}
                    </p>
                  ))
              : (visibleLines as string[]).map((line, i) => (
                  <p key={i} className="max-w-full text-balance">
                    {line}
                  </p>
                ))}
          </div>
        </div>

        {showCollapsed && (
          <div
            aria-hidden
            className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-[var(--color-surface)] to-transparent"
          />
        )}
      </div>

      <LyricsAttributionLine
        providerName={providerName}
        attribution={attribution}
      />

      {lines.length > COLLAPSED_LINES && (
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          className="mt-4 w-full rounded-xl border border-[var(--color-line)] py-2.5 text-sm font-medium transition-colors hover:border-[var(--color-accent)]"
        >
          {expanded ? "Show less" : `Show all ${lines.length} lines`}
        </button>
      )}
    </section>
  );
}
