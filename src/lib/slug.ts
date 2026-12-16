export type Platform =
  | "spotify"
  | "apple"
  | "youtube"
  | "deezer"
  | "tidal"
  | "amazon"
  | "unknown";

export type ParsedUrl = {
  platform: Platform;
  id: string;
  url: string;
};

const SLUG_PREFIX_TO_PLATFORM: Record<string, Platform> = {
  s: "spotify",
  y: "youtube",
  a: "apple",
  d: "deezer",
  t: "tidal",
  z: "amazon",
};

const PLATFORM_TO_SLUG_PREFIX: Record<string, string> = Object.fromEntries(
  Object.entries(SLUG_PREFIX_TO_PLATFORM).map(([k, v]) => [v, k]),
);

const PATTERNS: { platform: Platform; regex: RegExp }[] = [
  {
    platform: "spotify",
    regex:
      /open\.spotify\.com\/(?:intl-[a-z]{2}\/)?(?:track|album|episode)\/([a-zA-Z0-9]+)/,
  },
  {
    platform: "spotify",
    regex: /spotify:track:([a-zA-Z0-9]+)/,
  },
  {
    platform: "apple",
    regex: /music\.apple\.com\/[^/]+\/(?:album|song)\/[^/]+\/(\d+)/,
  },
  {
    platform: "apple",
    regex: /music\.apple\.com\/[^/]+\/album\/[^/]+\?i=(\d+)/,
  },
  {
    platform: "youtube",
    regex:
      /(?:music\.)?youtube\.com\/(?:watch\?v=|watch\?.*?&v=)([a-zA-Z0-9_-]{11})/,
  },
  {
    platform: "youtube",
    regex: /youtu\.be\/([a-zA-Z0-9_-]{11})/,
  },
  {
    platform: "deezer",
    regex: /deezer\.com\/(?:\w+\/)?track\/(\d+)/,
  },
  {
    platform: "tidal",
    regex: /tidal\.com\/(?:browse\/)?track\/(\d+)/,
  },
  {
    platform: "amazon",
    regex: /music\.amazon\.(?:com|co\.uk)\/albums\/[^/]+\/tracks\/([A-Z0-9]+)/,
  },
];

/** Obfuscate platform IDs so they aren't readable at a glance. */
export function encodeId(id: string): string {
  return Buffer.from(id, "utf8")
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

export function decodeId(encoded: string): string | null {
  try {
    let b64 = encoded.replace(/-/g, "+").replace(/_/g, "/");
    while (b64.length % 4) b64 += "=";
    return Buffer.from(b64, "base64").toString("utf8");
  } catch {
    return null;
  }
}

export function parseMusicUrl(input: string): ParsedUrl | null {
  const trimmed = input.trim();
  if (!trimmed) return null;

  let url = trimmed;
  if (!/^https?:\/\//i.test(url) && !url.includes(":")) {
    return null;
  }
  if (!/^https?:\/\//i.test(url)) {
    url = `https://${url}`;
  }

  for (const { platform, regex } of PATTERNS) {
    const match = url.match(regex);
    if (match?.[1]) {
      return { platform, id: match[1], url };
    }
  }
  return null;
}

/** Returns slug as `prefix/encodedId`, e.g. `s/MFZqSmpX...` */
export function encodeSlug(platform: string, id: string): string {
  const prefix = PLATFORM_TO_SLUG_PREFIX[platform] ?? "x";
  return `${prefix}/${encodeId(id)}`;
}

/** URL path segments under /s/, e.g. `{ platform: 's', id: 'MFZq...' }` */
export function slugToSegments(slug: string): { platform: string; id: string } | null {
  const slash = slug.match(/^([syadtzx])\/([A-Za-z0-9_-]+)$/);
  if (slash) return { platform: slash[1], id: slash[2] };
  return null;
}

export function songPagePath(platform: string, encodedId: string): string {
  return `/s/${platform}/${encodedId}`;
}

export function songPagePathFromSlug(slug: string): string | null {
  const segments = slugToSegments(slug);
  if (!segments) return null;
  return songPagePath(segments.platform, segments.id);
}

export function slugToPath(slug: string): string {
  return songPagePathFromSlug(slug) ?? `/s/${slug}`;
}

export function decodeSlug(
  platformOrSlug: string,
  encodedId?: string,
): { platform: string; id: string } | null {
  if (encodedId) {
    const platform = SLUG_PREFIX_TO_PLATFORM[platformOrSlug];
    if (!platform && platformOrSlug !== "x") return null;
    const id = decodeId(encodedId);
    if (!id) return null;
    return { platform: platform ?? "unknown", id };
  }

  const slashForm = platformOrSlug.match(/^([syadtzx])\/([A-Za-z0-9_-]+)$/);
  if (slashForm) {
    const [, prefix, enc] = slashForm;
    const id = decodeId(enc);
    if (!id) return null;
    if (prefix === "x") return { platform: "unknown", id };
    const platform = SLUG_PREFIX_TO_PLATFORM[prefix];
    if (platform) return { platform, id };
  }

  // Legacy: prefix immediately followed by raw id (s0VjIjW4...)
  const prefixed = platformOrSlug.match(/^([syadtzx])([a-zA-Z0-9_-]+)$/);
  if (prefixed) {
    const [, prefix, id] = prefixed;
    if (prefix === "x") return { platform: "unknown", id };
    const platform = SLUG_PREFIX_TO_PLATFORM[prefix];
    if (platform) return { platform, id };
  }

  // Legacy base64 slugs: spotify:trackId
  try {
    let b64 = platformOrSlug.replace(/-/g, "+").replace(/_/g, "/");
    while (b64.length % 4) b64 += "=";
    const raw = Buffer.from(b64, "base64").toString("utf8");
    const idx = raw.indexOf(":");
    if (idx === -1) return null;
    return { platform: raw.slice(0, idx), id: raw.slice(idx + 1) };
  } catch {
    return null;
  }
}

export function isLikelyUrl(input: string): boolean {
  return /^https?:\/\//i.test(input.trim()) || input.includes("spotify:track:");
}

export function buildSourceUrl(platform: string, id: string): string {
  switch (platform) {
    case "spotify":
      return `https://open.spotify.com/track/${id}`;
    case "apple":
      return `https://music.apple.com/song/${id}`;
    case "youtube":
      return `https://music.youtube.com/watch?v=${id}`;
    case "deezer":
      return `https://www.deezer.com/track/${id}`;
    case "tidal":
      return `https://tidal.com/track/${id}`;
    default:
      return id.startsWith("http") ? id : `https://${platform}/${id}`;
  }
}
