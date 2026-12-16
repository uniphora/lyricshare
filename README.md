# LyricShare

[![License](https://img.shields.io/github/license/uniphora/lyricshare)](./LICENSE)
[![Next.js](https://img.shields.io/badge/Next.js-15-black?logo=nextdotjs&logoColor=white)](https://nextjs.org/)
[![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind-4-38BDF8?logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)

**Share music with lyrics.**

Paste a streaming link or search for a song. LyricShare builds a clean, shareable page with lyrics from multiple sources. When a YouTube match is available, play along on the page — with timed karaoke when sync data exists, or plain lyrics otherwise.

## Features

- Resolve tracks from streaming links or text search
- Shareable song URLs
- Multiple lyrics providers with automatic fallback (synced preferred)
- In-browser playback with lyrics
- Optional admin panel for cache, providers, and access controls

## Supported platforms

| Platform | Link import | Search / enrich | Open in app | URL prefix |
|----------|:-----------:|:---------------:|:-----------:|:----------:|
| Spotify | Yes | Yes | Yes | `s` |
| Apple Music | Yes | Yes | Yes | `a` |
| YouTube Music | Yes | Yes | Yes | `y` |
| Deezer | — | Yes | Yes | `d` |
| Tidal | — | — | Yes | `t` |
| Amazon Music | — | — | Yes | `z` |

Shareable path:

```text
/s/{platform}/{id}
```

Example: `/s/s/...` (Spotify), `/s/a/...` (Apple Music), `/s/y/...` (YouTube).

## Lyrics providers

Providers are tried in order. Any **synced** result is preferred over unsynced text. In-app names are display aliases.

| Priority | In-app name | Provider | Synced |
|----------|-------------|----------|:------:|
| 1 | Aurora | Apple Music AMP | Often |
| 2 | Prism | Better Lyrics | Often |
| 3 | Halo | [Unison](https://unison.betterlyrics.org) | Often |
| 4 | Ledger | [LRCLIB](https://lrclib.net) | Often |
| 5 | Yonder | YouTube Music | Sometimes |
| 6 | Loom | Megalobiz | Sometimes |
| 7 | Glyph | Genius | No |
| 8 | Drift | lyrics.ovh | No |

You can switch source on a song page via **Source**. Individual provider misses are normal when another source succeeds.

## Install

Node.js 20+ recommended.

```bash
git clone https://github.com/uniphora/lyricshare.git
cd lyricshare
npm install
cp .env.example .env
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

| Variable | Description |
|----------|-------------|
| `ADMIN_PASSWORD` | `/admin` password (defaults to `admin` in development) |
| `ADMIN_SECRET` | Session cookie signing secret (optional; falls back to `ADMIN_PASSWORD`) |

Set strong values before any shared or production deployment.

Admin UI: `/admin`.

## Disclaimer

LyricShare is an independent project and is **not** affiliated with Spotify, Apple, YouTube, Genius, or any other music or lyrics service.

Lyrics are copyrighted. You are responsible for complying with applicable law and third-party terms. Some integrations use unofficial interfaces that may change or break. The software is provided **as is**, without warranty.

## License

See [LICENSE](./LICENSE).
