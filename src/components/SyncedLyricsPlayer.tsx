"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { LyricsAttributionLine } from "@/components/LyricsAttribution";
import type { SyncedLine } from "@/lib/lrc";
import type { LyricsAttribution } from "@/lib/types";

type DisplayLine = SyncedLine & { sourceIndex: number };

type SyncedLyricsPlayerProps = {
  videoId: string;
  syncedLines: SyncedLine[];
  /** When false, play audio with plain lyrics (no karaoke seek/highlight). */
  timedSync?: boolean;
  providerName: string | null;
  attribution?: LyricsAttribution | null;
  title?: string;
  artist?: string;
  onSyncStarted?: (started: boolean) => void;
  startSyncedPlayback?: boolean;
  onSyncedPlaybackStarted?: () => void;
};

const COLLAPSED_LINES = 6;
const COLLAPSED_MAX_HEIGHT = "12rem";

let ytApiPromise: Promise<void> | null = null;

function loadYouTubeAPI(): Promise<void> {
  if (typeof window === "undefined") return Promise.resolve();
  if (window.YT?.Player) return Promise.resolve();
  if (ytApiPromise) return ytApiPromise;

  ytApiPromise = new Promise((resolve) => {
    const previous = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      previous?.();
      resolve();
    };

    if (!document.querySelector('script[src*="youtube.com/iframe_api"]')) {
      const script = document.createElement("script");
      script.src = "https://www.youtube.com/iframe_api";
      document.head.appendChild(script);
    }
  });

  return ytApiPromise;
}

function findActiveIndex(lines: SyncedLine[], timeMs: number): number {
  let active = 0;
  for (let i = 0; i < lines.length; i++) {
    if (lines[i].timeInMs <= timeMs) active = i;
    else break;
  }
  return active;
}

/**
 * YouTube IFrame API replaces the mount node with an iframe. React must not
 * own that node — only a stable host wrapper — or unmount throws removeChild.
 */
function destroyYouTubePlayer(
  player: YT.Player | null,
  host: HTMLElement | null,
) {
  try {
    player?.stopVideo?.();
  } catch {
    // ignore
  }
  try {
    player?.destroy?.();
  } catch {
    // YT API can throw if iframe already removed
  }
  if (host) {
    try {
      host.replaceChildren();
    } catch {
      // ignore
    }
  }
}

function scrollActiveLine(
  container: HTMLElement,
  lineEl: HTMLElement,
  mode: "near-top" | "center",
) {
  const maxScroll = container.scrollHeight - container.clientHeight;
  const containerRect = container.getBoundingClientRect();
  const lineRect = lineEl.getBoundingClientRect();
  const smooth = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  let idealScrollTop: number;
  if (mode === "center") {
    const containerCenter = containerRect.top + containerRect.height / 2;
    const lineCenter = lineRect.top + lineRect.height / 2;
    idealScrollTop = container.scrollTop + (lineCenter - containerCenter);
  } else {
    const padding = 8;
    const lineHeight = lineRect.height || 32;
    const targetOffset = lineHeight + padding;
    idealScrollTop =
      container.scrollTop + (lineRect.top - containerRect.top - targetOffset);
  }

  const clampedScrollTop = Math.max(0, Math.min(idealScrollTop, maxScroll));

  if (Math.abs(container.scrollTop - clampedScrollTop) > 1) {
    container.scrollTo({
      top: clampedScrollTop,
      behavior: smooth ? "smooth" : "instant",
    });
  }
}

function formatTime(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${s.toString().padStart(2, "0")}`;
}

export function SyncedLyricsPlayer({
  videoId,
  syncedLines,
  timedSync = true,
  providerName,
  attribution = null,
  title,
  artist,
  onSyncStarted,
  startSyncedPlayback = false,
  onSyncedPlaybackStarted,
}: SyncedLyricsPlayerProps) {
  const [playing, setPlaying] = useState(false);
  const [started, setStarted] = useState(false);
  const [needsInteraction, setNeedsInteraction] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const [currentTime, setCurrentTime] = useState(0);
  const [playerReady, setPlayerReady] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);

  const playerHostRef = useRef<HTMLDivElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const fullscreenScrollRef = useRef<HTMLDivElement>(null);
  const fullscreenRootRef = useRef<HTMLDivElement>(null);
  const lineRefs = useRef<Map<number, HTMLButtonElement>>(new Map());
  const playerRef = useRef<YT.Player | null>(null);
  const rafRef = useRef(0);
  const pendingSeekRef = useRef<number | null>(null);
  const syncedLinesRef = useRef(syncedLines);
  const videoIdRef = useRef(videoId);

  syncedLinesRef.current = syncedLines;

  const displayLines = useMemo<DisplayLine[]>(
    () =>
      syncedLines
        .map((line, sourceIndex) => ({ ...line, sourceIndex }))
        .filter((line) => line.text.trim()),
    [syncedLines],
  );

  const markStarted = useCallback(() => {
    setStarted(true);
    onSyncStarted?.(true);
  }, [onSyncStarted]);

  const stopSyncLoop = useCallback(() => {
    cancelAnimationFrame(rafRef.current);
  }, []);

  const startSyncLoop = useCallback(() => {
    stopSyncLoop();

    const tick = () => {
      const player = playerRef.current;
      if (player?.getCurrentTime) {
        const timeSec = player.getCurrentTime();
        setCurrentTime(timeSec);
        if (timedSync) {
          const idx = findActiveIndex(syncedLinesRef.current, timeSec * 1000);
          setActiveIndex(idx);
        }
      }
      rafRef.current = requestAnimationFrame(tick);
    };

    rafRef.current = requestAnimationFrame(tick);
  }, [stopSyncLoop, timedSync]);

  const tryUnmuteAndPlay = useCallback(() => {
    const player = playerRef.current;
    if (!player) return;

    try {
      player.unMute();
      player.setVolume(100);
      player.playVideo();
    } catch {
      setNeedsInteraction(true);
      return;
    }

    window.setTimeout(() => {
      try {
        const state = player.getPlayerState?.();
        const muted = player.isMuted?.() ?? true;
        if (state !== YT.PlayerState.PLAYING || muted) {
          setNeedsInteraction(true);
        } else {
          setNeedsInteraction(false);
          startSyncLoop();
        }
      } catch {
        setNeedsInteraction(true);
      }
    }, 400);
  }, [startSyncLoop]);

  const teardownPlayer = useCallback(() => {
    stopSyncLoop();
    destroyYouTubePlayer(playerRef.current, playerHostRef.current);
    playerRef.current = null;
    setPlayerReady(false);
  }, [stopSyncLoop]);

  // Keep the active line in view while playing (timed sync only)
  useEffect(() => {
    if (!playing || !timedSync) return;
    const container = fullscreen
      ? fullscreenScrollRef.current
      : scrollRef.current;
    const lineEl = lineRefs.current.get(activeIndex);
    if (!container || !lineEl) return;
    scrollActiveLine(container, lineEl, fullscreen ? "center" : "near-top");
  }, [activeIndex, playing, fullscreen, timedSync]);

  useEffect(() => {
    if (!fullscreen) return;

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setFullscreen(false);
    };

    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKeyDown);

    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [fullscreen]);

  useEffect(() => {
    const onFullscreenChange = () => {
      if (!document.fullscreenElement) setFullscreen(false);
    };

    document.addEventListener("fullscreenchange", onFullscreenChange);
    return () =>
      document.removeEventListener("fullscreenchange", onFullscreenChange);
  }, []);

  // Drop stale player when the video changes
  useEffect(() => {
    if (videoIdRef.current === videoId) return;
    videoIdRef.current = videoId;
    teardownPlayer();
  }, [videoId, teardownPlayer]);

  // Create iframe once sync has started
  useEffect(() => {
    if (!started) return;

    let cancelled = false;

    (async () => {
      await loadYouTubeAPI();
      const host = playerHostRef.current;
      if (cancelled || !host) return;

      if (playerRef.current) {
        if (pendingSeekRef.current !== null) {
          playerRef.current.seekTo(pendingSeekRef.current, true);
          pendingSeekRef.current = null;
        }
        if (playing) tryUnmuteAndPlay();
        return;
      }

      // Disposable mount node — YT replaces it; React only owns `host`.
      host.replaceChildren();
      const mount = document.createElement("div");
      host.appendChild(mount);

      playerRef.current = new YT.Player(mount, {
        videoId,
        width: "1",
        height: "1",
        playerVars: {
          autoplay: 0,
          controls: 0,
          modestbranding: 1,
          rel: 0,
          playsinline: 1,
          origin: window.location.origin,
        },
        events: {
          onReady: () => {
            if (cancelled) return;
            setPlayerReady(true);
            if (pendingSeekRef.current !== null) {
              playerRef.current?.seekTo(pendingSeekRef.current, true);
              pendingSeekRef.current = null;
            }
            if (playing) tryUnmuteAndPlay();
          },
          onStateChange: (event) => {
            if (event.data === YT.PlayerState.PLAYING) {
              setNeedsInteraction(false);
              setPlaying(true);
              startSyncLoop();
            }
            if (event.data === YT.PlayerState.PAUSED) {
              stopSyncLoop();
              setPlaying(false);
            }
            if (event.data === YT.PlayerState.ENDED) {
              stopSyncLoop();
              setPlaying(false);
            }
          },
          onError: () => {
            setNeedsInteraction(true);
            setPlaying(false);
          },
        },
      });
    })();

    return () => {
      cancelled = true;
    };
  }, [
    started,
    playing,
    videoId,
    tryUnmuteAndPlay,
    startSyncLoop,
    stopSyncLoop,
  ]);

  useEffect(() => {
    if (playing) return;
    stopSyncLoop();
    try {
      playerRef.current?.pauseVideo?.();
    } catch {
      // ignore
    }
  }, [playing, stopSyncLoop]);

  useEffect(() => {
    return () => teardownPlayer();
  }, [teardownPlayer]);

  const seekToLine = useCallback(
    (line: DisplayLine) => {
      setActiveIndex(line.sourceIndex);
      markStarted();
      setExpanded(true);

      if (!timedSync) {
        if (!playing) setPlaying(true);
        return;
      }

      if (!playing && !playerRef.current) {
        pendingSeekRef.current = line.timeInMs / 1000;
        setPlaying(true);
        return;
      }

      const player = playerRef.current;
      if (!player) return;

      player.seekTo(line.timeInMs / 1000, true);
      setPlaying(true);
      tryUnmuteAndPlay();
    },
    [playing, timedSync, tryUnmuteAndPlay, markStarted],
  );

  const handleStart = useCallback(() => {
    setExpanded(true);
    markStarted();
    setPlaying(true);
    setNeedsInteraction(false);
  }, [markStarted]);

  useEffect(() => {
    if (!startSyncedPlayback) return;

    if (!started) {
      handleStart();
    } else if (!playing) {
      setPlaying(true);
      tryUnmuteAndPlay();
    }

    onSyncedPlaybackStarted?.();
  }, [
    startSyncedPlayback,
    started,
    playing,
    handleStart,
    tryUnmuteAndPlay,
    onSyncedPlaybackStarted,
  ]);

  const togglePlayPause = useCallback(() => {
    const player = playerRef.current;
    if (!player) {
      handleStart();
      return;
    }

    try {
      const state = player.getPlayerState?.();
      if (state === YT.PlayerState.PLAYING) {
        player.pauseVideo();
        setPlaying(false);
      } else {
        setPlaying(true);
        tryUnmuteAndPlay();
      }
    } catch {
      setPlaying(true);
      tryUnmuteAndPlay();
    }
  }, [handleStart, tryUnmuteAndPlay]);

  const enterFullscreen = useCallback(() => {
    setFullscreen(true);
    markStarted();
    setExpanded(true);
  }, [markStarted]);

  useEffect(() => {
    if (!fullscreen) return;

    const root = fullscreenRootRef.current;
    if (!root?.requestFullscreen) return;

    root.requestFullscreen().catch(() => {
      // Overlay fullscreen still works without the Fullscreen API.
    });
  }, [fullscreen]);

  const exitFullscreen = useCallback(async () => {
    if (document.fullscreenElement) {
      try {
        await document.exitFullscreen();
      } catch {
        // ignore
      }
    }
    setFullscreen(false);
  }, []);

  const renderLyricLines = (
    lines: DisplayLine[],
    registerRefs: boolean,
    textSizeClass: string,
  ) =>
    lines.map((line) => {
      const isActive =
        timedSync && line.sourceIndex === activeIndex && playing;
      const dimOthers = timedSync && started;
      return (
        <button
          key={`${line.timeInMs}-${line.sourceIndex}`}
          ref={
            registerRefs
              ? (el) => {
                  if (el) lineRefs.current.set(line.sourceIndex, el);
                  else lineRefs.current.delete(line.sourceIndex);
                }
              : undefined
          }
          type="button"
          onClick={() => seekToLine(line)}
          className={`block w-full max-w-full overflow-hidden rounded-xl px-3 py-1.5 text-left [overflow-wrap:anywhere] break-words transition-[opacity,background-color] duration-300 ${textSizeClass} ${
            dimOthers
              ? isActive
                ? "opacity-100"
                : "opacity-35"
              : "opacity-100 hover:bg-[var(--color-line)]/40"
          } cursor-pointer text-[var(--color-ink)] hover:opacity-100`}
        >
          {line.text}
        </button>
      );
    });

  if (!displayLines.length) {
    return (
      <div className="rounded-2xl border border-dashed border-[var(--color-line)] px-6 py-12 text-center">
        <p className="text-[var(--color-muted)]">
          No lyrics available for playback.
        </p>
      </div>
    );
  }

  const showCollapsed = !expanded && !started;
  const visibleLines = showCollapsed
    ? displayLines.slice(0, COLLAPSED_LINES)
    : displayLines;
  const hasMore = displayLines.length > COLLAPSED_LINES;
  const activeLine = displayLines.find((l) => l.sourceIndex === activeIndex);

  return (
    <>
      {fullscreen && (
        <div
          ref={fullscreenRootRef}
          className="fixed inset-0 z-40 flex flex-col bg-[var(--color-surface)] pb-[calc(3.5rem+max(0.75rem,env(safe-area-inset-bottom,0px)))]"
          aria-label="Fullscreen lyrics"
        >
          <div className="flex items-center justify-end px-4 pt-[max(0.75rem,env(safe-area-inset-top))] sm:px-6">
            <button
              type="button"
              onClick={exitFullscreen}
              aria-label="Exit fullscreen"
              className="rounded-full border border-[var(--color-line)] px-3 py-1.5 text-xs font-medium transition-colors hover:border-[var(--color-accent)]"
            >
              Exit fullscreen
            </button>
          </div>

          <div
            ref={fullscreenScrollRef}
            className="lyric-scroll min-h-0 flex-1 overflow-x-hidden overflow-y-auto px-6 sm:px-10"
          >
            <div className="flex min-h-full flex-col justify-center py-[40vh]">
              <div className="space-y-2 font-[family-name:var(--font-display)] text-2xl leading-relaxed sm:text-3xl sm:leading-loose">
                {renderLyricLines(displayLines, true, "")}
              </div>
            </div>
          </div>
        </div>
      )}

      <section
        aria-label={timedSync ? "Synced lyrics" : "Lyrics"}
        className={`space-y-6 ${fullscreen ? "sr-only" : ""}`}
        aria-hidden={fullscreen}
      >
        <div className="relative">
          <div
            ref={scrollRef}
            className={`lyric-scroll overflow-x-hidden pr-1 ${
              expanded || started
                ? "max-h-[45vh] overflow-y-auto"
                : "overflow-hidden"
            }`}
            style={showCollapsed ? { maxHeight: COLLAPSED_MAX_HEIGHT } : undefined}
          >
            <div className="space-y-1 font-[family-name:var(--font-display)] text-xl leading-relaxed sm:text-2xl sm:leading-loose">
              {renderLyricLines(
                showCollapsed ? visibleLines : displayLines,
                !fullscreen,
                "",
              )}
            </div>
          </div>

          {showCollapsed && hasMore && (
            <div
              aria-hidden
              className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-[var(--color-surface)] to-transparent"
            />
          )}
        </div>

        <LyricsAttributionLine
          providerName={providerName}
          attribution={attribution}
          className="text-xs text-[var(--color-muted)]"
        />

        {needsInteraction && (
          <button
            type="button"
            onClick={tryUnmuteAndPlay}
            className="w-full rounded-xl bg-[var(--color-accent)] py-3 text-sm font-medium text-white"
          >
            Tap to unmute and continue
          </button>
        )}

        {!playerReady && !needsInteraction && playing && (
          <p className="text-center text-sm text-[var(--color-muted)]">
            Loading player…
          </p>
        )}
      </section>

      <div
        ref={playerHostRef}
        className="pointer-events-none fixed top-0 left-0 h-px w-px overflow-hidden opacity-0"
        aria-hidden
      />

      <div
        className="fixed inset-x-0 bottom-0 z-50 mb-0 border-t border-[var(--color-line)] bg-[var(--color-surface)]/95 backdrop-blur-md"
        role="region"
        aria-label="Lyrics player"
      >
        <div className="mx-auto flex max-w-2xl items-center gap-3 px-5 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:px-8">
          <button
            type="button"
            onClick={togglePlayPause}
            aria-label={playing ? "Pause" : "Play"}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[var(--color-accent)] text-white transition-opacity hover:opacity-90"
          >
            {playing ? (
              <svg
                width="16"
                height="16"
                viewBox="0 0 16 16"
                fill="currentColor"
                aria-hidden
              >
                <rect x="3.5" y="2.5" width="3.5" height="11" rx="0.75" />
                <rect x="9" y="2.5" width="3.5" height="11" rx="0.75" />
              </svg>
            ) : (
              <span className="ml-0.5 text-sm">▶</span>
            )}
          </button>

          <div className="min-w-0 flex-1 overflow-hidden">
            <p className="line-clamp-2 text-sm font-medium leading-snug">
              {title ?? "Lyrics"}
            </p>
            <p className="line-clamp-1 text-xs text-[var(--color-muted)]">
              {artist ?? providerName ?? "YouTube playback"}
              {timedSync && activeLine ? ` · ${activeLine.text}` : ""}
            </p>
          </div>

          <span className="shrink-0 tabular-nums text-xs text-[var(--color-muted)]">
            {formatTime(currentTime)}
          </span>

          {fullscreen ? (
            <button
              type="button"
              onClick={exitFullscreen}
              aria-label="Exit fullscreen"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[var(--color-line)] text-[var(--color-muted)] transition-colors hover:border-[var(--color-accent)] hover:text-[var(--color-ink)]"
            >
              <svg
                width="16"
                height="16"
                viewBox="0 0 16 16"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.5"
                aria-hidden
              >
                <path d="M5.5 2.5H2.5V5.5M10.5 2.5H13.5V5.5M5.5 13.5H2.5V10.5M10.5 13.5H13.5V10.5" />
              </svg>
            </button>
          ) : (
            <button
              type="button"
              onClick={enterFullscreen}
              aria-label="Enter fullscreen lyrics"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[var(--color-line)] text-[var(--color-muted)] transition-colors hover:border-[var(--color-accent)] hover:text-[var(--color-ink)]"
            >
              <svg
                width="16"
                height="16"
                viewBox="0 0 16 16"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.5"
                aria-hidden
              >
                <path d="M2.5 5.5V2.5H5.5M10.5 2.5H13.5V5.5M2.5 10.5V13.5H5.5M13.5 10.5V13.5H10.5" />
              </svg>
            </button>
          )}
        </div>
      </div>
    </>
  );
}
