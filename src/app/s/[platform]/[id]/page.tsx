"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { LyricsView } from "@/components/LyricsView";
import { PlayModal } from "@/components/PlayModal";
import { ProviderModal } from "@/components/ProviderModal";
import { ShareImageScaffold } from "@/components/ShareImageScaffold";
import {
  EmptyState,
  LoadingScreen,
  LyricsSectionSkeleton,
} from "@/components/Skeleton";
import type { SongPageData } from "@/lib/songs";
import type { ProviderName } from "@/lib/types";
import { consumeSongStream } from "@/lib/stream-client";
import { SONG_LOAD_STAGES } from "@/lib/progress";

const LOADING_STAGES = SONG_LOAD_STAGES.map((s) => s.label);

function formatDuration(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}:${s.toString().padStart(2, "0")}`;
}

function AdaptiveBackdrop({ imageUrl }: { imageUrl: string | null }) {
  if (!imageUrl) return null;

  return (
    <div
      aria-hidden
      className="pointer-events-none fixed inset-0 -z-10 overflow-hidden"
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={imageUrl}
        alt=""
        className="absolute inset-0 h-full w-full scale-110 object-cover opacity-[0.12] blur-3xl saturate-150 dark:opacity-[0.08]"
      />
      <div className="absolute inset-0 bg-[var(--color-surface)]/80" />
    </div>
  );
}

export default function SongPage() {
  const params = useParams<{ platform: string; id: string }>();
  const platform = params.platform;
  const id = params.id;

  const [song, setSong] = useState<SongPageData | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingMode, setLoadingMode] = useState<"cache" | "build">("cache");
  const [loadingStage, setLoadingStage] = useState(0);
  const [loadingStatus, setLoadingStatus] = useState(LOADING_STAGES[0]);
  const [error, setError] = useState<string | null>(null);
  const [playOpen, setPlayOpen] = useState(false);
  const [providerOpen, setProviderOpen] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);
  const [syncPlayRequest, setSyncPlayRequest] = useState(false);
  const [linkCopied, setLinkCopied] = useState(false);

  const loadSong = useCallback(async () => {
    if (!platform || !id) return;
    setLoading(true);
    setLoadingMode("cache");
    setLoadingStage(0);
    setLoadingStatus(LOADING_STAGES[0]);
    setError(null);
    try {
      const data = await consumeSongStream(
        `/api/songs/${platform}/${id}?stream=1`,
        (message, stageIndex) => {
          // Progress only fires on cache miss — reveal the full stage UI.
          setLoadingMode("build");
          setLoadingStatus(message);
          setLoadingStage(stageIndex);
        },
      );
      setSong(data);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong");
    } finally {
      setLoading(false);
    }
  }, [platform, id]);

  useEffect(() => {
    loadSong();
  }, [loadSong]);

  const refreshLyrics = useCallback(
    async (provider?: ProviderName) => {
      if (!platform || !id) return;
      setActionLoading(true);
      setLoadingStatus(
        provider
          ? `Fetching lyrics from selected source…`
          : "Refreshing lyrics from all sources…",
      );
      try {
        const data = await consumeSongStream(
          `/api/songs/${platform}/${id}?stream=1`,
          (message) => setLoadingStatus(message),
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(provider ? { provider } : {}),
          },
        );
        setSong(data);
        setProviderOpen(false);
      } catch (e) {
        setError(e instanceof Error ? e.message : "Refresh failed");
      } finally {
        setActionLoading(false);
      }
    },
    [platform, id],
  );

  const clearCache = useCallback(async () => {
    if (!platform || !id) return;
    if (
      !window.confirm(
        "Remove this song from cache? It will reload on next visit.",
      )
    ) {
      return;
    }
    // Switch to the full-page loader first so SyncedLyricsPlayer unmounts cleanly
    // (YouTube replaces DOM nodes React shouldn't own).
    setActionLoading(true);
    setLoading(true);
    setLoadingMode("build");
    setLoadingStatus(LOADING_STAGES[0]);
    setSong(null);
    try {
      const res = await fetch(`/api/songs/${platform}/${id}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        const data = (await res.json()) as { error?: string };
        throw new Error(data.error ?? "Could not clear cache");
      }
      await new Promise<void>((resolve) =>
        requestAnimationFrame(() => resolve()),
      );
      await loadSong();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not clear cache");
      setLoading(false);
    } finally {
      setActionLoading(false);
    }
  }, [platform, id, loadSong]);

  if (loading) {
    return (
      <LoadingScreen
        mode={loadingMode}
        status={loadingStatus}
        stages={LOADING_STAGES}
        activeStage={loadingStage}
      />
    );
  }

  if (error || !song) {
    return (
      <main className="mx-auto flex min-h-dvh max-w-2xl flex-col items-center justify-center gap-4 px-5 text-center">
        <EmptyState
          icon="⚠️"
          title="Couldn't load this song"
          description={error ?? "Song not found — the link may be invalid or the track was removed."}
        />
        <Link
          href="/"
          className="rounded-xl bg-[var(--color-accent)] px-6 py-3 text-white no-underline"
        >
          Back home
        </Link>
      </main>
    );
  }

  const hasLyrics = Boolean(song.lyrics?.trim() || song.syncedLines?.length);
  const canPlayWithLyrics = Boolean(hasLyrics && song.videoId);

  return (
    <>
      <AdaptiveBackdrop imageUrl={song.albumArt} />
      <main
        className={`mx-auto min-h-dvh max-w-2xl min-w-0 overflow-x-clip px-5 pt-6 sm:px-8 sm:pt-10 ${
          canPlayWithLyrics
            ? "pb-[calc(3.5rem+max(0.75rem,env(safe-area-inset-bottom,0px)))]"
            : "pb-20"
        }`}
      >
        <nav className="mb-8 flex items-center justify-between gap-4">
          <Link
            href="/"
            className="inline-flex items-center gap-1 text-sm text-[var(--color-muted)] no-underline transition-colors hover:text-[var(--color-ink)]"
          >
            ← LShare
          </Link>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={actionLoading}
              onClick={() => setProviderOpen(true)}
              className="rounded-full border border-[var(--color-line)] px-3 py-1.5 text-xs font-medium transition-colors hover:border-[var(--color-accent)] disabled:opacity-50"
            >
              Source
            </button>
            <button
              type="button"
              disabled={actionLoading}
              onClick={() => refreshLyrics()}
              className="rounded-full border border-[var(--color-line)] px-3 py-1.5 text-xs font-medium transition-colors hover:border-[var(--color-accent)] disabled:opacity-50"
            >
              {actionLoading ? "Refreshing…" : "Refresh"}
            </button>
            <button
              type="button"
              disabled={actionLoading}
              onClick={clearCache}
              className="rounded-full border border-[var(--color-line)] px-3 py-1.5 text-xs text-[var(--color-muted)] transition-colors hover:border-red-400 hover:text-red-500 disabled:opacity-50"
            >
              Clear cache
            </button>
          </div>
        </nav>

        <header className="mb-10 flex flex-col gap-6 sm:flex-row sm:items-end">
          <div className="relative mx-auto h-52 w-52 shrink-0 sm:mx-0 sm:h-44 sm:w-44">
            {song.albumArt ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={song.albumArt}
                alt={`${song.title} cover art`}
                className="h-full w-full rounded-2xl object-cover shadow-xl ring-1 ring-black/10"
              />
            ) : (
              <div className="flex h-full w-full items-center justify-center rounded-2xl bg-[var(--color-line)] text-5xl">
                🎵
              </div>
            )}
          </div>

          <div className="min-w-0 flex-1 text-center sm:text-left">
            <p className="text-sm text-[var(--color-muted)]">
              {song.album ?? "Single"}
              {song.duration ? ` · ${formatDuration(song.duration)}` : ""}
            </p>
            <h1 className="mt-1 line-clamp-2 font-[family-name:var(--font-display)] text-3xl font-semibold leading-tight sm:text-4xl">
              {song.title}
            </h1>
            <p className="mt-2 line-clamp-1 text-lg text-[var(--color-muted)]">
              {song.artist}
            </p>

            <div className="mt-5 flex flex-wrap justify-center gap-3 sm:justify-start">
              <button
                type="button"
                onClick={() => setPlayOpen(true)}
                className="inline-flex items-center gap-2 rounded-full bg-[var(--color-accent)] px-5 py-2.5 text-sm font-medium text-white transition-opacity hover:opacity-90"
              >
                <svg
                  width="14"
                  height="14"
                  viewBox="0 0 16 16"
                  fill="currentColor"
                  aria-hidden
                >
                  <path d="M4.2 2.6a1 1 0 0 1 1.52-.86l8.1 5.4a1 1 0 0 1 0 1.72l-8.1 5.4A1 1 0 0 1 4 13.4V2.6c0-.07.01-.13.02-.2.06-.27.18-.4.18-.4z" />
                </svg>
                Play
              </button>
              <button
                type="button"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(window.location.href);
                    setLinkCopied(true);
                    window.setTimeout(() => setLinkCopied(false), 2000);
                  } catch {
                    // ignore clipboard failures
                  }
                }}
                className={`rounded-full border px-6 py-2.5 text-sm font-medium transition-colors ${
                  linkCopied
                    ? "border-[var(--color-accent)] text-[var(--color-accent)]"
                    : "border-[var(--color-line)] hover:border-[var(--color-accent)]"
                }`}
              >
                {linkCopied ? "Copied!" : "Copy link"}
              </button>
            </div>
          </div>
        </header>

        <div id="lyrics-section" className="relative min-w-0 space-y-10">
          {/*
            Keep lyrics mounted while refreshing so YouTube's iframe isn't torn
            out from under React (removeChild). Overlay shows progress instead.
          */}
          {actionLoading && (
            <div className="pointer-events-none absolute inset-0 z-20 rounded-2xl bg-[var(--color-surface)]/70 backdrop-blur-[2px]">
              <div className="sticky top-4 px-1">
                <LyricsSectionSkeleton status={loadingStatus} />
              </div>
            </div>
          )}

          {!hasLyrics && song.providerErrors?.length > 0 && (
            <div
              role="status"
              className={`rounded-2xl border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-sm text-amber-950 dark:text-amber-100 ${
                actionLoading ? "opacity-40" : ""
              }`}
            >
              <p className="font-medium text-[var(--color-ink)]">
                Lyrics sources reported errors
              </p>
              <ul className="mt-2 list-disc space-y-1 pl-5">
                {song.providerErrors.map((err) => (
                  <li key={`${err.provider}-${err.message}`}>
                    <span className="font-medium text-[var(--color-ink)]">
                      {err.provider}
                    </span>
                    : {err.message}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {!hasLyrics && (
            <div className={actionLoading ? "opacity-40" : undefined}>
              <EmptyState
                icon="📝"
                title="No lyrics found yet"
                description={
                  song.providerErrors?.length
                    ? "All available sources failed or returned nothing — see the errors above, then try another source or refresh."
                    : "Try another source or refresh — some tracks only appear on certain providers."
                }
                action={{
                  label: "Choose lyrics source",
                  onClick: () => setProviderOpen(true),
                }}
              />
            </div>
          )}

          {hasLyrics && (
            <div
              className={
                actionLoading ? "pointer-events-none opacity-40" : undefined
              }
              aria-busy={actionLoading || undefined}
            >
              <LyricsView
                lyrics={song.lyrics}
                syncedLines={song.syncedLines}
                providerName={song.lyricsProviderName}
                attribution={song.lyricsAttribution}
                isSynced={song.isSynced}
                videoId={song.videoId}
                title={song.title}
                artist={song.artist}
                startSyncedPlayback={syncPlayRequest}
                onSyncedPlaybackStarted={() => setSyncPlayRequest(false)}
              />
            </div>
          )}

          <ShareImageScaffold slug={song.slug} title={song.title} />
        </div>

        <PlayModal
          open={playOpen}
          onClose={() => setPlayOpen(false)}
          title={song.title}
          artist={song.artist}
          links={song.platformLinks}
          canPlayWithLyrics={canPlayWithLyrics}
          onPlayWithLyrics={() => {
            setSyncPlayRequest(true);
          }}
        />

        <ProviderModal
          open={providerOpen}
          onClose={() => setProviderOpen(false)}
          currentProvider={song.lyricsProvider}
          providers={song.availableProviders}
          loading={actionLoading}
          onSelect={(providerId) => refreshLyrics(providerId)}
        />
      </main>
    </>
  );
}
