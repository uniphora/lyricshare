"use client";

import { useEffect, useState } from "react";
import { PlatformLogo } from "@/components/PlatformLogo";
import type { PlatformLink } from "@/lib/types";

type PlayModalProps = {
  open: boolean;
  onClose: () => void;
  title: string;
  artist: string;
  links: PlatformLink[];
  canPlayWithLyrics?: boolean;
  onPlayWithLyrics?: () => void;
};

export function PlayModal({
  open,
  onClose,
  title,
  artist,
  links,
  canPlayWithLyrics = false,
  onPlayWithLyrics,
}: PlayModalProps) {
  const [view, setView] = useState<"choice" | "apps">("apps");

  useEffect(() => {
    if (!open) return;
    setView(canPlayWithLyrics ? "choice" : "apps");
  }, [open, canPlayWithLyrics]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center sm:items-center"
      role="dialog"
      aria-modal="true"
      aria-labelledby="play-modal-title"
    >
      <button
        type="button"
        className="absolute inset-0 bg-black/50 backdrop-blur-sm"
        aria-label="Close"
        onClick={onClose}
      />
      <div className="relative z-10 w-full max-w-md rounded-t-3xl border border-[var(--color-line)] bg-[var(--color-surface-elevated)] p-6 shadow-2xl sm:rounded-3xl">
        {view === "choice" ? (
          <>
            <div className="mb-5">
              <h2
                id="play-modal-title"
                className="font-[family-name:var(--font-display)] text-xl font-semibold"
              >
                How would you like to play?
              </h2>
              <p className="mt-1 text-sm text-[var(--color-muted)]">
                {title} · {artist}
              </p>
            </div>

            <div className="flex flex-col gap-2">
              <button
                type="button"
                onClick={() => {
                  onPlayWithLyrics?.();
                  onClose();
                }}
                className="flex items-center gap-3 rounded-xl border border-[var(--color-line)] px-4 py-3.5 text-left transition-colors hover:border-[var(--color-accent)] hover:bg-[var(--color-accent-soft)]"
              >
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[var(--color-accent)] text-white">
                  ♪
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block font-medium">Play with lyrics</span>
                  <span className="mt-0.5 block text-xs text-[var(--color-muted)]">
                    In-page playback with lyrics on this page
                  </span>
                </span>
              </button>

              <button
                type="button"
                onClick={() => setView("apps")}
                className="flex items-center gap-3 rounded-xl border border-[var(--color-line)] px-4 py-3.5 text-left transition-colors hover:border-[var(--color-accent)] hover:bg-[var(--color-accent-soft)]"
              >
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[var(--color-line)] text-lg">
                  ↗
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block font-medium">Play on my apps</span>
                  <span className="mt-0.5 block text-xs text-[var(--color-muted)]">
                    Open in Spotify, Apple Music, and more
                  </span>
                </span>
              </button>
            </div>
          </>
        ) : (
          <>
            <div className="mb-5">
              <h2
                id="play-modal-title"
                className="font-[family-name:var(--font-display)] text-xl font-semibold"
              >
                Play on your app
              </h2>
              <p className="mt-1 text-sm text-[var(--color-muted)]">
                {title} · {artist}
              </p>
            </div>

            <ul className="flex flex-col gap-2">
              {links.map((link) => (
                <li key={link.platform + link.url}>
                  <a
                    href={link.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-3 rounded-xl border border-[var(--color-line)] px-4 py-3 transition-colors hover:border-[var(--color-accent)] hover:bg-[var(--color-accent-soft)]"
                  >
                    <PlatformLogo
                      platform={link.platform}
                      name={link.name}
                      color={link.color}
                      className="h-9 w-9"
                    />
                    <span className="min-w-0 flex-1">
                      <span className="block font-medium">{link.name}</span>
                      {(link.trackTitle || link.trackArtist) && (
                        <span className="mt-0.5 block truncate text-xs opacity-50">
                          {[link.trackTitle, link.trackArtist]
                            .filter(Boolean)
                            .join(" · ")}
                        </span>
                      )}
                    </span>
                    <span className="ml-auto shrink-0 text-[var(--color-muted)]">
                      ↗
                    </span>
                  </a>
                </li>
              ))}
            </ul>

            {canPlayWithLyrics && (
              <button
                type="button"
                onClick={() => setView("choice")}
                className="mt-4 w-full text-sm text-[var(--color-muted)] transition-colors hover:text-[var(--color-ink)]"
              >
                ← Back
              </button>
            )}
          </>
        )}

        <button
          type="button"
          onClick={onClose}
          className="mt-5 w-full rounded-xl py-3 text-sm text-[var(--color-muted)] transition-colors hover:text-[var(--color-ink)]"
        >
          Close
        </button>
      </div>
    </div>
  );
}
