import { getDb } from "../db";
import type { ProviderName } from "../types";

export type AdminSettings = {
  provider_names: Record<string, string>;
  disabled_providers: ProviderName[];
  blocked_ips: string[];
  maintenance_mode: boolean;
  public_access_disabled: boolean;
  site_password: string | null;
  admin_password: string | null;
  mismatch_threshold: number;
  spotify_truth_threshold: number;
};

const DEFAULTS: AdminSettings = {
  provider_names: {},
  disabled_providers: [],
  blocked_ips: [],
  maintenance_mode: false,
  public_access_disabled: false,
  site_password: null,
  admin_password: null,
  mismatch_threshold: 0.35,
  spotify_truth_threshold: 0.7,
};

function parseJson<T>(value: string | null, fallback: T): T {
  if (!value) return fallback;
  try {
    return JSON.parse(value) as T;
  } catch {
    return fallback;
  }
}

function parseThreshold(value: string | null, fallback: number): number {
  if (!value) return fallback;
  const n = Number(value);
  if (!Number.isFinite(n) || n < 0 || n > 1) return fallback;
  return n;
}

export function ensureAdminTables() {
  const db = getDb();
  db.exec(`
    CREATE TABLE IF NOT EXISTS admin_settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );
  `);
}

export function getAdminSetting(key: string): string | null {
  ensureAdminTables();
  const row = getDb()
    .prepare("SELECT value FROM admin_settings WHERE key = ?")
    .get(key) as { value: string } | undefined;
  return row?.value ?? null;
}

export function setAdminSetting(key: string, value: string) {
  ensureAdminTables();
  getDb()
    .prepare(
      `INSERT INTO admin_settings (key, value) VALUES (?, ?)
       ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
    )
    .run(key, value);
}

const KNOWN_PROVIDERS = new Set<string>([
  "apple",
  "betterlyrics",
  "unison",
  "lrclib",
  "youtube",
  "megalobiz",
  "genius",
  "lyricsovh",
]);

export function getAdminSettings(): AdminSettings {
  const rawNames = parseJson(
    getAdminSetting("provider_names"),
    DEFAULTS.provider_names,
  );
  const provider_names = Object.fromEntries(
    Object.entries(rawNames).filter(([id]) => KNOWN_PROVIDERS.has(id)),
  );
  const disabled_providers = parseJson(
    getAdminSetting("disabled_providers"),
    DEFAULTS.disabled_providers,
  ).filter((id) => KNOWN_PROVIDERS.has(id));

  return {
    provider_names,
    disabled_providers,
    blocked_ips: parseJson(getAdminSetting("blocked_ips"), DEFAULTS.blocked_ips),
    maintenance_mode: getAdminSetting("maintenance_mode") === "true",
    public_access_disabled: getAdminSetting("public_access_disabled") === "true",
    site_password: getAdminSetting("site_password"),
    admin_password: getAdminSetting("admin_password"),
    mismatch_threshold: parseThreshold(
      getAdminSetting("mismatch_threshold"),
      DEFAULTS.mismatch_threshold,
    ),
    spotify_truth_threshold: parseThreshold(
      getAdminSetting("spotify_truth_threshold"),
      DEFAULTS.spotify_truth_threshold,
    ),
  };
}

export function updateAdminSettings(partial: Partial<AdminSettings>) {
  if (partial.provider_names !== undefined) {
    setAdminSetting("provider_names", JSON.stringify(partial.provider_names));
  }
  if (partial.disabled_providers !== undefined) {
    setAdminSetting("disabled_providers", JSON.stringify(partial.disabled_providers));
  }
  if (partial.blocked_ips !== undefined) {
    setAdminSetting("blocked_ips", JSON.stringify(partial.blocked_ips));
  }
  if (partial.maintenance_mode !== undefined) {
    setAdminSetting("maintenance_mode", partial.maintenance_mode ? "true" : "false");
  }
  if (partial.public_access_disabled !== undefined) {
    setAdminSetting(
      "public_access_disabled",
      partial.public_access_disabled ? "true" : "false",
    );
  }
  if (partial.site_password !== undefined) {
    if (partial.site_password) {
      setAdminSetting("site_password", partial.site_password);
    } else {
      getDb().prepare("DELETE FROM admin_settings WHERE key = ?").run("site_password");
    }
  }
  if (partial.admin_password !== undefined) {
    if (partial.admin_password) {
      setAdminSetting("admin_password", partial.admin_password);
    } else {
      getDb().prepare("DELETE FROM admin_settings WHERE key = ?").run("admin_password");
    }
  }
  if (partial.mismatch_threshold !== undefined) {
    setAdminSetting("mismatch_threshold", String(partial.mismatch_threshold));
  }
  if (partial.spotify_truth_threshold !== undefined) {
    setAdminSetting("spotify_truth_threshold", String(partial.spotify_truth_threshold));
  }
}

export function isProviderDisabled(providerId: string): boolean {
  const settings = getAdminSettings();
  return settings.disabled_providers.includes(providerId as ProviderName);
}

export function getProviderNameOverride(providerId: string): string | null {
  const settings = getAdminSettings();
  return settings.provider_names[providerId] ?? null;
}

export function isIpBlocked(ip: string): boolean {
  const settings = getAdminSettings();
  return settings.blocked_ips.includes(ip);
}

export function clearAllCache(): number {
  const database = getDb();
  // Checkpoint WAL so a clear isn't blocked by leftover readers.
  try {
    database.pragma("wal_checkpoint(TRUNCATE)");
  } catch {
    // Non-fatal — DELETE can still succeed without a checkpoint.
  }
  const result = database.prepare("DELETE FROM songs").run();
  return result.changes;
}

export function getCacheStats(): { songCount: number; oldestCachedAt: number | null } {
  const countRow = getDb()
    .prepare("SELECT COUNT(*) as c FROM songs")
    .get() as { c: number };
  const oldestRow = getDb()
    .prepare("SELECT MIN(cached_at) as oldest FROM songs")
    .get() as { oldest: number | null };
  return { songCount: countRow.c, oldestCachedAt: oldestRow.oldest };
}
