const PLATFORM_LOGOS: Record<string, string> = {
  spotify: "/logos/spotify.png",
  applemusic: "/logos/Apple_Music.png",
  apple: "/logos/Apple_Music.png",
  youtubemusic: "/logos/Youtube_Music.png",
  youtube: "/logos/Youtube_Music.png",
  deezer: "/logos/deezer.png",
  tidal: "/logos/tidal.png",
};

function normalizePlatform(platform: string): string {
  return platform.toLowerCase().replace(/[\s_-]+/g, "");
}

export function platformLogoSrc(platform: string): string | null {
  return PLATFORM_LOGOS[normalizePlatform(platform)] ?? null;
}

export function PlatformLogo({
  platform,
  name,
  color,
  className = "h-8 w-8",
}: {
  platform: string;
  name: string;
  color?: string;
  className?: string;
}) {
  const src = platformLogoSrc(platform);

  if (src) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={src}
        alt=""
        width={32}
        height={32}
        className={`shrink-0 rounded-md object-contain ${className}`}
        decoding="async"
      />
    );
  }

  const initial = (name.trim()[0] || "?").toUpperCase();
  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center rounded-md text-xs font-semibold text-white ${className}`}
      style={{ backgroundColor: color || "#666666" }}
      aria-hidden
    >
      {initial}
    </span>
  );
}
