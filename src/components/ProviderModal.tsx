"use client";

import type { ProviderName } from "@/lib/types";

type ProviderOption = {
  id: ProviderName;
  name: string;
  tagline: string;
  available: boolean;
  synced?: boolean;
};

type ProviderModalProps = {
  open: boolean;
  onClose: () => void;
  currentProvider: string | null;
  providers: ProviderOption[];
  onSelect: (providerId: ProviderName) => void;
  loading?: boolean;
};

function SyncedIcon() {
  return (
    <svg
      viewBox="0 0 16 16"
      fill="none"
      aria-hidden
      className="h-3 w-3 shrink-0 text-[var(--color-accent)]"
    >
      <circle cx="8" cy="8" r="6.25" stroke="currentColor" strokeWidth="1.5" />
      <path
        d="M8 4.5V8l2.25 1.5"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function ProviderModal({
  open,
  onClose,
  currentProvider,
  providers,
  onSelect,
  loading,
}: ProviderModalProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center sm:items-center"
      role="dialog"
      aria-modal="true"
      aria-labelledby="provider-modal-title"
    >
      <button
        type="button"
        className="absolute inset-0 bg-black/50 backdrop-blur-sm"
        aria-label="Close"
        onClick={onClose}
      />
      <div className="relative z-10 max-h-[85dvh] w-full max-w-md overflow-y-auto rounded-t-3xl border border-[var(--color-line)] bg-[var(--color-surface-elevated)] p-5 shadow-2xl sm:rounded-3xl">
        <h2
          id="provider-modal-title"
          className="font-[family-name:var(--font-display)] text-lg font-semibold"
        >
          Lyrics source
        </h2>
        <p className="mt-0.5 text-xs text-[var(--color-muted)]">
          Aliases only — not the original provider names.
        </p>

        <ul className="mt-3 grid grid-cols-1 gap-1.5 sm:grid-cols-2">
          {providers.map((provider) => {
            const isActive = provider.id === currentProvider;
            return (
              <li key={provider.id}>
                <button
                  type="button"
                  disabled={!provider.available || loading}
                  onClick={() => onSelect(provider.id)}
                  title={provider.tagline}
                  className={`flex w-full items-center gap-2 rounded-lg border px-2.5 py-2 text-left transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${
                    isActive
                      ? "border-[var(--color-accent)] bg-[var(--color-accent-soft)]"
                      : "border-[var(--color-line)] hover:border-[var(--color-accent)] hover:bg-[var(--color-accent-soft)]/50"
                  }`}
                >
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-1">
                      <span className="truncate text-sm font-medium">
                        {provider.name}
                      </span>
                      {provider.synced && (
                        <span title="Time-synced lyrics" className="inline-flex">
                          <SyncedIcon />
                          <span className="sr-only">Time-synced</span>
                        </span>
                      )}
                    </span>
                    <span className="mt-0.5 block truncate text-[11px] leading-tight text-[var(--color-muted)]">
                      {provider.tagline}
                    </span>
                  </span>
                  {isActive ? (
                    <span className="shrink-0 text-[10px] font-medium uppercase tracking-wide text-[var(--color-accent)]">
                      On
                    </span>
                  ) : !provider.available ? (
                    <span className="shrink-0 text-[10px] text-[var(--color-muted)]">
                      N/A
                    </span>
                  ) : null}
                </button>
              </li>
            );
          })}
        </ul>

        <button
          type="button"
          onClick={onClose}
          className="mt-4 w-full rounded-xl py-2.5 text-sm text-[var(--color-muted)] transition-colors hover:text-[var(--color-ink)]"
        >
          Cancel
        </button>
      </div>
    </div>
  );
}
