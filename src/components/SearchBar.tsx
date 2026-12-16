"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  EmptyState,
  SearchSuggestionsSkeleton,
} from "@/components/Skeleton";

type SearchResult = {
  title: string;
  artist: string;
  albumArt?: string;
  url: string;
  duration: number;
};

const PLATFORM_HINTS: { test: RegExp; label: string }[] = [
  { test: /open\.spotify\.com|spotify:track:/i, label: "Spotify" },
  { test: /music\.apple\.com/i, label: "Apple Music" },
  { test: /(?:music\.)?youtube\.com|youtu\.be/i, label: "YouTube Music" },
  { test: /deezer\.com/i, label: "Deezer" },
  { test: /tidal\.com/i, label: "Tidal" },
];

function resolveLoadingMessage(input: string): string {
  const trimmed = input.trim();
  const looksLikeUrl =
    /^https?:\/\//i.test(trimmed) || trimmed.includes("spotify:track:");

  if (!looksLikeUrl) {
    return `Searching YouTube Music for “${trimmed.slice(0, 48)}${trimmed.length > 48 ? "…" : ""}”…`;
  }

  const platform = PLATFORM_HINTS.find(({ test }) => test.test(trimmed))?.label;
  if (platform) return `Parsing ${platform} link and fetching metadata…`;
  return "Parsing streaming link and fetching metadata…";
}

export function SearchBar() {
  const router = useRouter();
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [loadingMessage, setLoadingMessage] = useState("");
  const [searchLoading, setSearchLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [suggestions, setSuggestions] = useState<SearchResult[]>([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [searchedQuery, setSearchedQuery] = useState("");
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  const submit = useCallback(
    async (value: string) => {
      const trimmed = value.trim();
      if (!trimmed) return;

      setLoading(true);
      setError(null);
      setShowSuggestions(false);
      setLoadingMessage(resolveLoadingMessage(trimmed));

      try {
        const res = await fetch("/api/resolve", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ input: trimmed }),
        });
        const data = (await res.json()) as {
          path?: string;
          error?: string;
        };
        if (!res.ok || !data.path) {
          setError(data.error ?? "Could not find that song");
          return;
        }
        setLoadingMessage("Opening lyrics page…");
        router.push(data.path);
      } catch {
        setError("Connection failed. Try again.");
      } finally {
        setLoading(false);
      }
    },
    [router],
  );

  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);

    const trimmed = input.trim();
    const looksLikeUrl =
      /^https?:\/\//i.test(trimmed) || trimmed.includes("spotify:track:");

    if (!trimmed || looksLikeUrl || trimmed.length < 2) {
      setSuggestions([]);
      setSearchLoading(false);
      setShowSuggestions(false);
      return;
    }

    setSearchLoading(true);
    setSearchedQuery("");
    debounceRef.current = setTimeout(async () => {
      try {
        const res = await fetch(`/api/search?q=${encodeURIComponent(trimmed)}`);
        const data = (await res.json()) as { results?: SearchResult[] };
        setSuggestions(data.results ?? []);
        setSearchedQuery(trimmed);
        setShowSuggestions(true);
      } catch {
        setSuggestions([]);
      } finally {
        setSearchLoading(false);
      }
    }, 350);

    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [input]);

  useEffect(() => {
    function onClickOutside(e: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setShowSuggestions(false);
      }
    }
    document.addEventListener("mousedown", onClickOutside);
    return () => document.removeEventListener("mousedown", onClickOutside);
  }, []);

  const showDropdown =
    showSuggestions && (searchLoading || suggestions.length > 0 || searchedQuery.length > 0);

  return (
    <div ref={containerRef} className="relative w-full">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          submit(input);
        }}
        className="flex flex-col gap-3 sm:flex-row"
      >
        <label htmlFor="song-input" className="sr-only">
          Song link or search
        </label>
        <input
          id="song-input"
          type="text"
          value={input}
          onChange={(e) => {
            setInput(e.target.value);
            setError(null);
          }}
          onFocus={() => {
            if (suggestions.length || searchLoading) setShowSuggestions(true);
          }}
          placeholder="Paste a link or search a song…"
          autoComplete="off"
          disabled={loading}
          className="min-w-0 flex-1 rounded-2xl border border-[var(--color-line)] bg-[var(--color-surface-elevated)] px-5 py-4 text-base text-[var(--color-ink)] outline-none transition-shadow placeholder:text-[var(--color-muted)] focus:border-[var(--color-accent)] focus:ring-2 focus:ring-[var(--color-accent-soft)] disabled:opacity-60"
        />
        <button
          type="submit"
          disabled={loading || !input.trim()}
          className="rounded-2xl bg-[var(--color-accent)] px-8 py-4 text-base font-medium text-white transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {loading ? "Finding…" : "Open lyrics"}
        </button>
      </form>

      {loading && (
        <div
          role="status"
          aria-live="polite"
          className="mt-3 rounded-xl border border-[var(--color-line)] bg-[var(--color-surface-elevated)] px-4 py-3"
        >
          <p className="text-sm font-medium text-[var(--color-accent)]">
            {loadingMessage}
          </p>
        </div>
      )}

      {error && (
        <div role="alert" className="mt-3">
          <EmptyState
            icon="🔍"
            title="Couldn't find that song"
            description={error}
            action={{
              label: "Try again",
              onClick: () => setError(null),
            }}
          />
        </div>
      )}

      {showDropdown && !loading && (
        <>
          {searchLoading && <SearchSuggestionsSkeleton />}

          {!searchLoading && suggestions.length > 0 && (
            <ul
              role="listbox"
              className="absolute top-full z-20 mt-2 max-h-72 w-full overflow-auto rounded-2xl border border-[var(--color-line)] bg-[var(--color-surface-elevated)] py-2 shadow-lg"
            >
              {suggestions.map((item) => (
                <li key={item.url}>
                  <button
                    type="button"
                    role="option"
                    onClick={() => submit(item.url)}
                    className="flex w-full items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-[var(--color-accent-soft)]"
                  >
                    {item.albumArt ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={item.albumArt}
                        alt=""
                        className="h-11 w-11 shrink-0 rounded-lg object-cover"
                      />
                    ) : (
                      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-[var(--color-line)] text-lg">
                        🎵
                      </div>
                    )}
                    <span className="min-w-0">
                      <span className="block truncate font-medium">
                        {item.title}
                      </span>
                      <span className="block truncate text-sm text-[var(--color-muted)]">
                        {item.artist}
                      </span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}

          {!searchLoading && suggestions.length === 0 && searchedQuery && (
            <div className="absolute top-full z-20 mt-2 w-full rounded-2xl border border-[var(--color-line)] bg-[var(--color-surface-elevated)] p-4 shadow-lg">
              <EmptyState
                icon="🔍"
                title="No matches"
                description={`Nothing found on YouTube Music for "${searchedQuery}". Try a direct link instead.`}
              />
            </div>
          )}
        </>
      )}
    </div>
  );
}

function formatDuration(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}:${s.toString().padStart(2, "0")}`;
}

export { formatDuration };
