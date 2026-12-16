"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { SearchBar } from "@/components/SearchBar";
import { EmptyState, HomeRecentSkeleton } from "@/components/Skeleton";

type RecentSong = {
  slug: string;
  path: string;
  title: string;
  artist: string;
  albumArt: string | null;
};

const PLATFORMS = [
  { name: "Spotify", logo: "/logos/spotify.png" },
  { name: "Apple Music", logo: "/logos/Apple_Music.png" },
  { name: "YouTube Music", logo: "/logos/Youtube_Music.png" },
  { name: "Deezer", logo: "/logos/deezer.png" },
  { name: "Tidal", logo: "/logos/tidal.png" },
] as const;

const FEATURES = [
  {
    icon: "🔗",
    title: "Paste any link",
    description:
      "Drop a track URL from Spotify, Apple Music, YouTube Music, and more — LShare resolves it instantly.",
  },
  {
    icon: "🎤",
    title: "Synced lyrics",
    description:
      "Follow along with time-synced lyrics that scroll as the song plays, matched via YouTube.",
  },
  {
    icon: "📤",
    title: "Share the moment",
    description:
      "Copy a clean link or generate a share image so friends can read the lyrics behind the song.",
  },
] as const;

export default function HomePage() {
  const [recent, setRecent] = useState<RecentSong[]>([]);
  const [recentLoading, setRecentLoading] = useState(true);
  const [recentError, setRecentError] = useState(false);

  useEffect(() => {
    setRecentLoading(true);
    setRecentError(false);
    fetch("/api/recent")
      .then((r) => r.json())
      .then((d: { songs?: RecentSong[] }) => setRecent(d.songs ?? []))
      .catch(() => setRecentError(true))
      .finally(() => setRecentLoading(false));
  }, []);

  return (
    <main className="mx-auto flex min-h-dvh max-w-2xl min-w-0 flex-col overflow-x-clip px-5 pb-16 pt-10 sm:px-8 sm:pt-16">
      <header className="mb-10">
        <Link href="/" className="inline-flex items-center gap-2.5 no-underline">
          <span className="text-3xl" aria-hidden>
            🎵
          </span>
          <span className="font-[family-name:var(--font-display)] text-2xl font-semibold text-[var(--color-ink)]">
            LShare
          </span>
        </Link>
        <p className="mt-3 max-w-md text-[var(--color-muted)]">
          Paste a link from your favorite streaming service — then share the
          lyrics behind the song.
        </p>
      </header>

      <SearchBar />

      <section className="mt-8 w-full min-w-0" aria-label="Supported platforms">
        <p className="mb-3 text-xs text-[var(--color-muted)]">Works with</p>
        <ul className="flex w-full min-w-0 flex-wrap items-center gap-4">
          {PLATFORMS.map((platform) => (
            <li key={platform.name} className="shrink-0">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={platform.logo}
                alt={platform.name}
                title={platform.name}
                className="h-7 w-auto max-w-[7rem] object-contain opacity-80 transition-opacity hover:opacity-100 dark:brightness-110"
              />
            </li>
          ))}
        </ul>
      </section>

      <section className="mt-14 w-full min-w-0" aria-label="Recent songs">
        <h2 className="mb-4 text-sm font-medium uppercase tracking-widest text-[var(--color-muted)]">
          Recent
        </h2>

        {recentLoading && (
          <>
            <p role="status" className="mb-3 text-sm text-[var(--color-muted)]">
              Loading your recent tracks…
            </p>
            <HomeRecentSkeleton />
          </>
        )}

        {!recentLoading && recentError && (
          <EmptyState
            icon="⚠️"
            title="Couldn't load recent songs"
            description="Your history is stored locally — try refreshing the page."
          />
        )}

        {!recentLoading && !recentError && recent.length === 0 && (
          <EmptyState
            title="No recent songs yet"
            description="Search or paste a link above — your last few tracks will show up here."
          />
        )}

        {!recentLoading && !recentError && recent.length > 0 && (
          <ul className="grid w-full min-w-0 gap-2">
            {recent.map((song) => (
              <li key={song.slug} className="min-w-0">
                <Link
                  href={song.path}
                  className="flex w-full min-w-0 items-center gap-3 overflow-hidden rounded-xl border border-[var(--color-line)] p-3 transition-colors hover:border-[var(--color-accent)] hover:bg-[var(--color-accent-soft)]"
                >
                  {song.albumArt ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={song.albumArt}
                      alt=""
                      className="h-12 w-12 shrink-0 rounded-lg object-cover"
                    />
                  ) : (
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-[var(--color-line)]">
                      🎵
                    </div>
                  )}
                  <span className="min-w-0 flex-1 overflow-hidden">
                    <span className="line-clamp-2 block font-medium leading-snug">
                      {song.title}
                    </span>
                    <span className="line-clamp-1 block text-sm text-[var(--color-muted)]">
                      {song.artist}
                    </span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="mt-16 w-full min-w-0" aria-label="Features">
        <h2 className="font-[family-name:var(--font-display)] text-xl font-semibold text-[var(--color-ink)]">
          Everything you need to share lyrics
        </h2>
        <p className="mt-2 text-sm text-[var(--color-muted)]">
          LShare turns a streaming link into a readable, shareable lyrics page
          — no app install required.
        </p>
        <ul className="mt-6 grid w-full min-w-0 gap-4">
          {FEATURES.map((feature) => (
            <li
              key={feature.title}
              className="w-full min-w-0 rounded-xl border border-[var(--color-line)] bg-[var(--color-surface-elevated)] p-5"
            >
              <span className="text-2xl" aria-hidden>
                {feature.icon}
              </span>
              <h3 className="mt-2 font-medium text-[var(--color-ink)]">
                {feature.title}
              </h3>
              <p className="mt-1 text-sm leading-relaxed text-[var(--color-muted)]">
                {feature.description}
              </p>
            </li>
          ))}
        </ul>
      </section>

      <section className="mt-16 w-full min-w-0" aria-label="Platform support">
        <h2 className="font-[family-name:var(--font-display)] text-xl font-semibold text-[var(--color-ink)]">
          One link, every platform
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-[var(--color-muted)]">
          Whether you listen on Spotify, Apple Music, YouTube Music, Deezer, or
          Tidal — paste the URL and LShare finds the track, pulls lyrics from
          multiple sources, and matches playback through YouTube when available.
        </p>
        <ul className="mt-6 flex w-full min-w-0 flex-wrap items-center justify-center gap-6 rounded-2xl border border-[var(--color-line)] bg-[var(--color-surface-elevated)] px-6 py-8">
          {PLATFORMS.map((platform) => (
            <li key={platform.name} className="shrink-0">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={platform.logo}
                alt={platform.name}
                title={platform.name}
                className="h-9 w-auto max-w-[6.5rem] object-contain opacity-75 dark:brightness-110"
              />
            </li>
          ))}
        </ul>
      </section>

      <footer className="mt-16 w-full min-w-0 border-t border-[var(--color-line)] pt-10 text-center">
        <p className="font-[family-name:var(--font-display)] text-sm font-medium text-[var(--color-ink)]">
          LShare
        </p>
        <p className="mt-1 text-xs text-[var(--color-muted)]">
          Lyrics for the songs you love
        </p>
        <p className="mx-auto mt-6 max-w-md text-xs leading-relaxed text-[var(--color-muted)]">
          Disclaimer: LShare is an independent tool and is not affiliated with,
          endorsed by, or connected to Spotify, Apple, Google, Deezer, Tidal, or
          any other music platform. Lyrics are sourced from third-party
          providers and may be incomplete or inaccurate. Song metadata and
          artwork belong to their respective rights holders.
        </p>
        <p className="mt-4 text-xs text-[var(--color-muted)]">
          © {new Date().getFullYear()} LShare
        </p>
      </footer>
    </main>
  );
}
