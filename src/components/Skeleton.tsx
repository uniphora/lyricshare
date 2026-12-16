"use client";

type SkeletonProps = {
  className?: string;
};

export function Skeleton({ className = "" }: SkeletonProps) {
  return (
    <div
      aria-hidden
      className={`animate-pulse rounded-lg bg-[var(--color-line)] ${className}`}
    />
  );
}

type LoadingStatusProps = {
  status: string;
  stages?: string[];
  activeStage?: number;
};

const LOADING_STATUS_MIN_WIDTH = "20rem";

export function LoadingStatus({
  status,
  stages,
  activeStage = 0,
}: LoadingStatusProps) {
  return (
    <div className="mb-6 w-full space-y-3" style={{ minWidth: LOADING_STATUS_MIN_WIDTH }}>
      <div
        className="mx-auto min-h-[1.25rem]"
        style={{ width: LOADING_STATUS_MIN_WIDTH }}
      >
        <p
          role="status"
          aria-live="polite"
          className="text-center text-sm font-medium text-[var(--color-accent)]"
        >
          {status}
        </p>
      </div>
      {stages && stages.length > 1 && (
        <ul
          className="mx-auto space-y-1.5 text-left"
          style={{ width: LOADING_STATUS_MIN_WIDTH }}
          aria-hidden
        >
          {stages.map((stage, i) => {
            const done = i < activeStage;
            const current = i === activeStage;
            return (
              <li
                key={stage}
                className={`flex items-center gap-2 text-xs transition-colors ${
                  current
                    ? "text-[var(--color-ink)]"
                    : done
                      ? "text-[var(--color-muted)]"
                      : "text-[var(--color-muted)]/50"
                }`}
              >
                <span
                  className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full text-[10px] ${
                    done
                      ? "bg-[var(--color-accent-soft)] text-[var(--color-accent)]"
                      : current
                        ? "bg-[var(--color-accent)] text-white"
                        : "bg-[var(--color-line)]"
                  }`}
                >
                  {done ? "✓" : i + 1}
                </span>
                <span className="min-w-0 flex-1 truncate">{stage}</span>
              </li>
            );
          })}
        </ul>
      )}
      <div className="h-1 overflow-hidden rounded-full bg-[var(--color-line)]">
        <div
          className="mx-auto h-full rounded-full bg-[var(--color-accent)] transition-all duration-500"
          style={{
            width: stages?.length
              ? `${((activeStage + 1) / stages.length) * 100}%`
              : "30%",
            maxWidth: LOADING_STATUS_MIN_WIDTH,
          }}
        />
      </div>
    </div>
  );
}

export function LoadingScreen({
  status,
  stages,
  activeStage = 0,
  mode = "build",
}: {
  status?: string;
  stages?: string[];
  activeStage?: number;
  /** "cache" = spinner only; "build" = spinner + stage list */
  mode?: "cache" | "build";
}) {
  const showDetails = mode === "build" && status;

  return (
    <main className="mx-auto flex min-h-dvh max-w-2xl flex-col items-center justify-center px-5 pb-20 pt-6 sm:px-8">
      <div
        className="flex flex-col items-center text-center"
        style={{ width: "20rem" }}
      >
        <div
          className="mb-8 h-14 w-14 animate-spin rounded-full border-[3px] border-[var(--color-line)] border-t-[var(--color-accent)]"
          aria-hidden
        />
        <div
          className={`w-full overflow-hidden transition-[opacity,max-height,transform] duration-500 ease-out ${
            showDetails
              ? "max-h-80 translate-y-0 opacity-100"
              : "max-h-0 -translate-y-2 opacity-0"
          }`}
          aria-hidden={!showDetails}
        >
          {showDetails && (
            <LoadingStatus
              status={status}
              stages={stages}
              activeStage={activeStage}
            />
          )}
        </div>
        {mode === "cache" && (
          <p className="sr-only" role="status" aria-live="polite">
            Loading…
          </p>
        )}
      </div>
    </main>
  );
}

export function SongPageSkeleton({
  status,
  stages,
  activeStage = 0,
}: {
  status: string;
  stages?: string[];
  activeStage?: number;
}) {
  return (
    <main className="mx-auto min-h-dvh max-w-2xl px-5 pb-20 pt-6 sm:px-8 sm:pt-10">
      <nav className="mb-8 flex items-center justify-between gap-4">
        <Skeleton className="h-4 w-20" />
        <div className="flex gap-2">
          <Skeleton className="h-7 w-16 rounded-full" />
          <Skeleton className="h-7 w-16 rounded-full" />
          <Skeleton className="h-7 w-20 rounded-full" />
        </div>
      </nav>

      <LoadingStatus
        status={status}
        stages={stages}
        activeStage={activeStage}
      />

      <header className="mb-10 flex flex-col gap-6 sm:flex-row sm:items-end">
        <Skeleton className="mx-auto h-52 w-52 shrink-0 rounded-2xl sm:mx-0 sm:h-44 sm:w-44" />
        <div className="min-w-0 flex-1 space-y-3">
          <Skeleton className="h-4 w-32" />
          <Skeleton className="h-9 w-4/5 max-w-sm" />
          <Skeleton className="h-6 w-2/5 max-w-xs" />
          <Skeleton className="h-4 w-24" />
          <div className="flex gap-3 pt-2">
            <Skeleton className="h-10 w-28 rounded-full" />
            <Skeleton className="h-10 w-24 rounded-full" />
          </div>
        </div>
      </header>

      <section className="space-y-4" aria-label="Loading lyrics">
        <Skeleton className="h-4 w-16" />
        <Skeleton className="h-28 w-full rounded-2xl" />
        <div className="space-y-2">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton
              key={i}
              className={`h-7 ${i % 3 === 0 ? "w-[70%]" : i % 3 === 1 ? "w-[80%]" : "w-[90%]"}`}
            />
          ))}
        </div>
      </section>
    </main>
  );
}

export function HomeRecentSkeleton() {
  return (
    <ul className="grid gap-2" aria-hidden>
      {Array.from({ length: 3 }).map((_, i) => (
        <li
          key={i}
          className="flex items-center gap-3 rounded-xl border border-[var(--color-line)] p-3"
        >
          <Skeleton className="h-12 w-12 shrink-0 rounded-lg" />
          <div className="min-w-0 flex-1 space-y-2">
            <Skeleton className="h-4 w-3/5" />
            <Skeleton className="h-3 w-2/5" />
          </div>
        </li>
      ))}
    </ul>
  );
}

export function SearchSuggestionsSkeleton() {
  return (
    <ul
      className="absolute top-full z-20 mt-2 w-full overflow-hidden rounded-2xl border border-[var(--color-line)] bg-[var(--color-surface-elevated)] py-2 shadow-lg"
      aria-hidden
    >
      {Array.from({ length: 4 }).map((_, i) => (
        <li key={i} className="flex items-center gap-3 px-4 py-3">
          <Skeleton className="h-11 w-11 shrink-0 rounded-lg" />
          <div className="min-w-0 flex-1 space-y-2">
            <Skeleton className="h-4 w-4/5" />
            <Skeleton className="h-3 w-1/2" />
          </div>
        </li>
      ))}
    </ul>
  );
}

type EmptyStateProps = {
  title: string;
  description?: string;
  action?: { label: string; onClick: () => void };
  icon?: string;
};

export function EmptyState({
  title,
  description,
  action,
  icon = "🎵",
}: EmptyStateProps) {
  return (
    <div className="rounded-2xl border border-dashed border-[var(--color-line)] px-6 py-10 text-center">
      <span className="text-3xl opacity-40" aria-hidden>
        {icon}
      </span>
      <p className="mt-3 text-lg font-medium">{title}</p>
      {description && (
        <p className="mt-2 text-sm text-[var(--color-muted)]">{description}</p>
      )}
      {action && (
        <button
          type="button"
          onClick={action.onClick}
          className="mt-5 rounded-full bg-[var(--color-accent)] px-6 py-2.5 text-sm font-medium text-white"
        >
          {action.label}
        </button>
      )}
    </div>
  );
}

export function LyricsSectionSkeleton({ status }: { status?: string }) {
  return (
    <section className="relative space-y-4" aria-label="Loading lyrics">
      {status && (
        <p role="status" className="text-sm text-[var(--color-accent)]">
          {status}
        </p>
      )}
      <Skeleton className="h-4 w-16" />
      <Skeleton className="h-28 w-full rounded-2xl" />
      <div className="space-y-2">
        {Array.from({ length: 4 }).map((_, i) => (
          <Skeleton
            key={i}
            className={`h-7 ${i % 3 === 0 ? "w-[70%]" : i % 3 === 1 ? "w-[80%]" : "w-[90%]"}`}
          />
        ))}
      </div>
    </section>
  );
}
