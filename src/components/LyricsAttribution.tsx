import type { LyricsAttribution } from "@/lib/types";

export function LyricsAttributionLine({
  providerName,
  attribution,
  className = "mt-3 text-xs text-[var(--color-muted)]",
}: {
  providerName: string | null;
  attribution?: LyricsAttribution | null;
  className?: string;
}) {
  if (attribution) {
    return (
      <p className={className}>
        Lyrics from{" "}
        {attribution.sourceUrl ? (
          <a
            href={attribution.sourceUrl}
            target="_blank"
            rel="noreferrer"
            className="underline decoration-[var(--color-line)] underline-offset-2 hover:text-[var(--color-ink)]"
          >
            {attribution.sourceName}
          </a>
        ) : (
          attribution.sourceName
        )}
        {attribution.submitterName ? (
          <>
            {" · submitted by "}
            {attribution.submitterUrl ? (
              <a
                href={attribution.submitterUrl}
                target="_blank"
                rel="noreferrer"
                className="underline decoration-[var(--color-line)] underline-offset-2 hover:text-[var(--color-ink)]"
              >
                {attribution.submitterName}
              </a>
            ) : (
              attribution.submitterName
            )}
          </>
        ) : null}
      </p>
    );
  }

  if (!providerName) return null;
  return (
    <p className={className}>Lyrics provided by {providerName}</p>
  );
}
