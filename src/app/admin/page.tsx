"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import type { AdminSettings } from "@/lib/admin/settings";
import type { ProviderName } from "@/lib/types";

type ProviderInfo = {
  id: ProviderName;
  name: string;
  tagline: string;
};

type AdminPayload = {
  settings: AdminSettings;
  cache: { songCount: number; oldestCachedAt: number | null };
  providers: ProviderInfo[];
};

function formatDate(ts: number | null): string {
  if (!ts) return "—";
  return new Date(ts).toLocaleString();
}

export default function AdminPage() {
  const router = useRouter();
  const [data, setData] = useState<AdminPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [newIp, setNewIp] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/settings");
      if (res.status === 401) {
        router.replace("/admin/login");
        return;
      }
      if (!res.ok) throw new Error("Failed to load admin settings");
      setData((await res.json()) as AdminPayload);
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "Load failed");
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    load();
  }, [load]);

  async function saveSettings(patch: Partial<AdminSettings>) {
    if (!data) return;
    setSaving(true);
    setMessage(null);

    try {
      const res = await fetch("/api/admin/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(patch),
      });
      if (!res.ok) throw new Error("Save failed");
      const body = (await res.json()) as { settings: AdminSettings };
      setData({ ...data, settings: body.settings });
      setMessage("Saved");
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "Save failed");
    } finally {
      setSaving(false);
    }
  }

  async function clearCache() {
    if (!window.confirm("Clear all cached songs?")) return;
    setSaving(true);
    setMessage(null);

    try {
      const res = await fetch("/api/admin/settings", { method: "DELETE" });
      const body = (await res.json().catch(() => ({}))) as {
        deleted?: number;
        error?: string;
      };
      if (!res.ok) {
        throw new Error(body.error ?? `Clear failed (${res.status})`);
      }
      setMessage(`Cleared ${body.deleted ?? 0} cached song(s)`);
      await load();
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "Clear failed");
    } finally {
      setSaving(false);
    }
  }

  async function logout() {
    await fetch("/api/admin/logout", { method: "POST" });
    router.replace("/admin/login");
    router.refresh();
  }

  if (loading || !data) {
    return (
      <main className="mx-auto flex min-h-dvh max-w-3xl items-center justify-center px-5">
        <p className="text-[var(--color-muted)]">Loading admin…</p>
      </main>
    );
  }

  const { settings, cache, providers } = data;

  return (
    <main className="mx-auto min-h-dvh max-w-3xl px-5 py-10">
      <header className="mb-10 flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-[family-name:var(--font-display)] text-3xl font-semibold">
            Admin
          </h1>
          <p className="mt-1 text-sm text-[var(--color-muted)]">
            Cache, providers, and site controls
          </p>
        </div>
        <div className="flex gap-2">
          <Link
            href="/"
            className="rounded-full border border-[var(--color-line)] px-4 py-2 text-sm no-underline"
          >
            Site
          </Link>
          <button
            type="button"
            onClick={logout}
            className="rounded-full border border-[var(--color-line)] px-4 py-2 text-sm"
          >
            Log out
          </button>
        </div>
      </header>

      {message && (
        <p className="mb-6 rounded-xl border border-[var(--color-line)] bg-[var(--color-surface-elevated)] px-4 py-3 text-sm">
          {message}
        </p>
      )}

      <section className="mb-10 space-y-4 rounded-2xl border border-[var(--color-line)] p-5">
        <h2 className="text-lg font-medium">Cache</h2>
        <p className="text-sm text-[var(--color-muted)]">
          {cache.songCount} song(s) cached · oldest entry {formatDate(cache.oldestCachedAt)}
        </p>
        <button
          type="button"
          disabled={saving}
          onClick={clearCache}
          className="rounded-xl border border-red-300 px-4 py-2 text-sm text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30"
        >
          Clear all cache
        </button>
      </section>

      <section className="mb-10 space-y-4 rounded-2xl border border-[var(--color-line)] p-5">
        <h2 className="text-lg font-medium">Lyrics providers</h2>
        <p className="text-sm text-[var(--color-muted)]">
          Rename in-app codenames or take down individual sources.
        </p>
        <ul className="space-y-4">
          {providers.map((provider) => {
            const disabled = settings.disabled_providers.includes(provider.id);
            const displayName =
              settings.provider_names[provider.id] ?? provider.name;

            return (
              <li
                key={provider.id}
                className="rounded-xl border border-[var(--color-line)] p-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="font-medium">{provider.name}</p>
                    <p className="text-xs text-[var(--color-muted)]">
                      {provider.id} · {provider.tagline}
                    </p>
                  </div>
                  <label className="flex items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      checked={disabled}
                      onChange={(e) => {
                        const next = e.target.checked
                          ? [...settings.disabled_providers, provider.id]
                          : settings.disabled_providers.filter(
                              (id) => id !== provider.id,
                            );
                        saveSettings({ disabled_providers: next });
                      }}
                    />
                    Disabled
                  </label>
                </div>
                <label className="mt-3 block text-sm">
                  Display name
                  <input
                    type="text"
                    defaultValue={displayName}
                    onBlur={(e) => {
                      const value = e.target.value.trim();
                      const next = { ...settings.provider_names };
                      if (!value || value === provider.name) {
                        delete next[provider.id];
                      } else {
                        next[provider.id] = value;
                      }
                      saveSettings({ provider_names: next });
                    }}
                    className="mt-1 w-full rounded-lg border border-[var(--color-line)] bg-[var(--color-surface-elevated)] px-3 py-2"
                  />
                </label>
              </li>
            );
          })}
        </ul>
      </section>

      <section className="mb-10 space-y-4 rounded-2xl border border-[var(--color-line)] p-5">
        <h2 className="text-lg font-medium">Matching thresholds</h2>
        <p className="text-sm text-[var(--color-muted)]">
          Control how strictly cross-platform track matching and Spotify metadata
          enrichment behave (0–1).
        </p>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block text-sm">
            Reject mismatch &lt;
            <input
              type="number"
              min={0}
              max={1}
              step={0.05}
              defaultValue={settings.mismatch_threshold}
              key={`mismatch-${settings.mismatch_threshold}`}
              onBlur={(e) => {
                const value = Number(e.target.value);
                if (Number.isFinite(value)) {
                  saveSettings({ mismatch_threshold: value });
                }
              }}
              className="mt-1 w-full rounded-lg border border-[var(--color-line)] bg-[var(--color-surface-elevated)] px-3 py-2"
            />
          </label>
          <label className="block text-sm">
            Spotify truth ≥
            <input
              type="number"
              min={0}
              max={1}
              step={0.05}
              defaultValue={settings.spotify_truth_threshold}
              key={`spotify-${settings.spotify_truth_threshold}`}
              onBlur={(e) => {
                const value = Number(e.target.value);
                if (Number.isFinite(value)) {
                  saveSettings({ spotify_truth_threshold: value });
                }
              }}
              className="mt-1 w-full rounded-lg border border-[var(--color-line)] bg-[var(--color-surface-elevated)] px-3 py-2"
            />
            <span className="mt-1 block text-xs text-[var(--color-muted)]">
              Above this, the main page title/artist (and lyrics query) use
              Spotify. Below it, the original platform names are kept.
            </span>
          </label>
        </div>
      </section>

      <section className="mb-10 space-y-4 rounded-2xl border border-[var(--color-line)] p-5">
        <h2 className="text-lg font-medium">Blocked IPs</h2>
        <ul className="space-y-2">
          {settings.blocked_ips.length === 0 && (
            <li className="text-sm text-[var(--color-muted)]">No blocked IPs</li>
          )}
          {settings.blocked_ips.map((ip) => (
            <li
              key={ip}
              className="flex items-center justify-between rounded-lg border border-[var(--color-line)] px-3 py-2 text-sm"
            >
              <span>{ip}</span>
              <button
                type="button"
                onClick={() =>
                  saveSettings({
                    blocked_ips: settings.blocked_ips.filter((item) => item !== ip),
                  })
                }
                className="text-red-500"
              >
                Remove
              </button>
            </li>
          ))}
        </ul>
        <div className="flex gap-2">
          <input
            type="text"
            value={newIp}
            onChange={(e) => setNewIp(e.target.value)}
            placeholder="e.g. 203.0.113.42"
            className="flex-1 rounded-lg border border-[var(--color-line)] bg-[var(--color-surface-elevated)] px-3 py-2 text-sm"
          />
          <button
            type="button"
            disabled={!newIp.trim() || saving}
            onClick={() => {
              const ip = newIp.trim();
              if (settings.blocked_ips.includes(ip)) return;
              saveSettings({ blocked_ips: [...settings.blocked_ips, ip] });
              setNewIp("");
            }}
            className="rounded-lg bg-[var(--color-accent)] px-4 py-2 text-sm text-white"
          >
            Block
          </button>
        </div>
      </section>

      <section className="mb-10 space-y-4 rounded-2xl border border-[var(--color-line)] p-5">
        <h2 className="text-lg font-medium">Admin account</h2>
        <label className="block text-sm">
          Admin password
          <input
            type="password"
            placeholder={settings.admin_password ? "••••••••" : "Set a new password"}
            onBlur={(e) => {
              const value = e.target.value.trim();
              if (!value) return;
              saveSettings({ admin_password: value });
              e.target.value = "";
            }}
            className="mt-1 w-full rounded-lg border border-[var(--color-line)] bg-[var(--color-surface-elevated)] px-3 py-2"
          />
          <span className="mt-1 block text-xs text-[var(--color-muted)]">
            Leave blank to keep the current password. Stored in the database; overrides{" "}
            <code className="text-[10px]">ADMIN_PASSWORD</code> env when set.
          </span>
        </label>
      </section>

      <section className="space-y-4 rounded-2xl border border-[var(--color-line)] p-5">
        <h2 className="text-lg font-medium">Site access</h2>

        <label className="flex items-center justify-between gap-4 text-sm">
          <span>Maintenance mode</span>
          <input
            type="checkbox"
            checked={settings.maintenance_mode}
            onChange={(e) =>
              saveSettings({ maintenance_mode: e.target.checked })
            }
          />
        </label>

        <label className="flex items-center justify-between gap-4 text-sm">
          <span>Require password for public access</span>
          <input
            type="checkbox"
            checked={settings.public_access_disabled}
            onChange={(e) =>
              saveSettings({ public_access_disabled: e.target.checked })
            }
          />
        </label>

        <label className="block text-sm">
          Site password
          <input
            type="password"
            placeholder={settings.site_password ? "••••••••" : "Set a password"}
            onBlur={(e) => {
              const value = e.target.value.trim();
              if (!value) return;
              saveSettings({ site_password: value });
              e.target.value = "";
            }}
            className="mt-1 w-full rounded-lg border border-[var(--color-line)] bg-[var(--color-surface-elevated)] px-3 py-2"
          />
          <span className="mt-1 block text-xs text-[var(--color-muted)]">
            Leave blank to keep the current password. Users will be sent to /gate.
          </span>
        </label>
      </section>
    </main>
  );
}
