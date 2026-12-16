"use client";

type ShareImageScaffoldProps = {
  slug: string;
  title: string;
};

/** Placeholder UI for upcoming social share image generation */
export function ShareImageScaffold({ slug, title }: ShareImageScaffoldProps) {
  return (
    <section
      aria-label="Share image"
      className="rounded-2xl border border-dashed border-[var(--color-line)] p-5"
    >
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="text-sm font-medium uppercase tracking-widest text-[var(--color-muted)]">
            Share card
          </h2>
          <p className="mt-2 text-sm text-[var(--color-muted)]">
            Generate a lyric card for social media — coming soon.
          </p>
        </div>
        <span className="text-2xl opacity-40" aria-hidden>
          🖼
        </span>
      </div>
      <button
        type="button"
        disabled
        title="Coming soon"
        className="mt-4 w-full cursor-not-allowed rounded-xl border border-[var(--color-line)] py-3 text-sm text-[var(--color-muted)] opacity-60"
        data-slug={slug}
        data-title={title}
      >
        Generate image (soon)
      </button>
    </section>
  );
}
