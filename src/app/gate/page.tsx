"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

export default function GatePage() {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setLoading(true);
    setError(null);

    try {
      const res = await fetch("/api/gate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });

      if (!res.ok) {
        const data = (await res.json()) as { error?: string };
        throw new Error(data.error ?? "Invalid password");
      }

      router.replace("/");
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Access denied");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center px-5 text-center">
      <p className="text-4xl" aria-hidden>
        🔒
      </p>
      <h1 className="mt-4 font-[family-name:var(--font-display)] text-2xl font-semibold">
        Password required
      </h1>
      <p className="mt-2 text-sm text-[var(--color-muted)]">
        This instance of LShare is private. Enter the site password to continue.
      </p>

      <form onSubmit={handleSubmit} className="mt-8 space-y-4 text-left">
        <label className="block">
          <span className="text-sm text-[var(--color-muted)]">Password</span>
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="mt-1 w-full rounded-xl border border-[var(--color-line)] bg-[var(--color-surface-elevated)] px-4 py-3 outline-none focus:border-[var(--color-accent)]"
            required
          />
        </label>

        {error && (
          <p className="text-sm text-red-500" role="alert">
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={loading}
          className="w-full rounded-xl bg-[var(--color-accent)] py-3 text-sm font-medium text-white disabled:opacity-50"
        >
          {loading ? "Checking…" : "Enter"}
        </button>
      </form>

      <Link
        href="/maintenance"
        className="mt-8 text-sm text-[var(--color-muted)] no-underline hover:text-[var(--color-ink)]"
      >
        Site status
      </Link>
    </main>
  );
}
