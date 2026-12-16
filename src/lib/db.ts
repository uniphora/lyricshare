import Database from "better-sqlite3";
import fs from "fs";
import path from "path";

const DATA_DIR = path.join(process.cwd(), "data");
const DB_PATH = path.join(DATA_DIR, "lshare.db");
const MAX_CACHED_SONGS = 100;

export type CachedSong = {
  slug: string;
  platform: string;
  platform_id: string;
  source_url: string;
  title: string;
  artist: string;
  album: string | null;
  album_art: string | null;
  duration: number;
  lyrics: string | null;
  synced_lines: string | null;
  lyrics_provider: string | null;
  lyrics_attribution: string | null;
  is_synced: number;
  platform_links: string | null;
  video_id: string | null;
  spotify_id: string | null;
  available_providers: string | null;
  cached_at: number;
};

let db: Database.Database | null = null;

export function getDb(): Database.Database {
  if (db) return db;
  fs.mkdirSync(DATA_DIR, { recursive: true });
  db = new Database(DB_PATH);
  db.pragma("journal_mode = WAL");
  db.exec(`
    CREATE TABLE IF NOT EXISTS songs (
      slug TEXT PRIMARY KEY,
      platform TEXT NOT NULL,
      platform_id TEXT NOT NULL,
      source_url TEXT NOT NULL,
      title TEXT NOT NULL,
      artist TEXT NOT NULL,
      album TEXT,
      album_art TEXT,
      duration INTEGER NOT NULL DEFAULT 0,
      lyrics TEXT,
      synced_lines TEXT,
      lyrics_provider TEXT,
      is_synced INTEGER NOT NULL DEFAULT 0,
      platform_links TEXT,
      video_id TEXT,
      spotify_id TEXT,
      available_providers TEXT,
      cached_at INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_songs_cached_at ON songs(cached_at DESC);
  `);

  const columns = (
    db.prepare("PRAGMA table_info(songs)").all() as { name: string }[]
  ).map((c) => c.name);
  if (!columns.includes("video_id")) {
    db.exec("ALTER TABLE songs ADD COLUMN video_id TEXT");
  }
  if (!columns.includes("spotify_id")) {
    db.exec("ALTER TABLE songs ADD COLUMN spotify_id TEXT");
  }
  if (!columns.includes("available_providers")) {
    db.exec("ALTER TABLE songs ADD COLUMN available_providers TEXT");
  }
  if (!columns.includes("lyrics_attribution")) {
    db.exec("ALTER TABLE songs ADD COLUMN lyrics_attribution TEXT");
  }

  return db;
}

export function getCachedSong(slug: string): CachedSong | null {
  const row = getDb()
    .prepare("SELECT * FROM songs WHERE slug = ?")
    .get(slug) as CachedSong | undefined;
  return row ?? null;
}

export function cacheSong(song: Omit<CachedSong, "cached_at">): CachedSong {
  const cached_at = Date.now();
  const db = getDb();
  db.prepare(
    `INSERT INTO songs (
      slug, platform, platform_id, source_url, title, artist, album, album_art,
      duration, lyrics, synced_lines, lyrics_provider, lyrics_attribution, is_synced, platform_links,
      video_id, spotify_id, available_providers, cached_at
    ) VALUES (
      @slug, @platform, @platform_id, @source_url, @title, @artist, @album, @album_art,
      @duration, @lyrics, @synced_lines, @lyrics_provider, @lyrics_attribution, @is_synced, @platform_links,
      @video_id, @spotify_id, @available_providers, @cached_at
    )
    ON CONFLICT(slug) DO UPDATE SET
      source_url = excluded.source_url,
      title = excluded.title,
      artist = excluded.artist,
      album = excluded.album,
      album_art = excluded.album_art,
      duration = excluded.duration,
      lyrics = excluded.lyrics,
      synced_lines = excluded.synced_lines,
      lyrics_provider = excluded.lyrics_provider,
      lyrics_attribution = excluded.lyrics_attribution,
      is_synced = excluded.is_synced,
      platform_links = excluded.platform_links,
      video_id = excluded.video_id,
      spotify_id = excluded.spotify_id,
      available_providers = excluded.available_providers,
      cached_at = excluded.cached_at`,
  ).run({ ...song, cached_at });

  pruneOldSongs();
  return { ...song, cached_at };
}

export function deleteCachedSong(slug: string): boolean {
  const result = getDb().prepare("DELETE FROM songs WHERE slug = ?").run(slug);
  return result.changes > 0;
}

function pruneOldSongs() {
  const db = getDb();
  const count = (
    db.prepare("SELECT COUNT(*) as c FROM songs").get() as { c: number }
  ).c;
  if (count <= MAX_CACHED_SONGS) return;
  db.prepare(
    `DELETE FROM songs WHERE slug NOT IN (
      SELECT slug FROM songs ORDER BY cached_at DESC LIMIT ?
    )`,
  ).run(MAX_CACHED_SONGS);
}

export function getRecentSongs(limit = 8): CachedSong[] {
  return getDb()
    .prepare("SELECT * FROM songs ORDER BY cached_at DESC LIMIT ?")
    .all(limit) as CachedSong[];
}
