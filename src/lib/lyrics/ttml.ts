import type { SyncedLine } from "../lrc";

export function parseTtmlTime(value: string): number {
  const parts = value.split(":");
  if (parts.length === 3) {
    const [h, m, s] = parts;
    return (
      parseInt(h) * 3600000 +
      parseInt(m) * 60000 +
      parseFloat(s.replace(",", ".")) * 1000
    );
  }
  if (parts.length === 2) {
    const [m, s] = parts;
    return parseInt(m) * 60000 + parseFloat(s.replace(",", ".")) * 1000;
  }
  return parseFloat(value) * 1000;
}

/** Parse TTML (line or word/syllable timed) into SyncedLine[]. */
export function parseTtmlToLines(ttml: string): SyncedLine[] {
  const lines: SyncedLine[] = [];

  // Prefer paragraph-level lines when present (cleaner karaoke).
  const pRegex =
    /<p[^>]*begin="(?<begin>[^"]+)"[^>]*>(?<inner>[\s\S]*?)<\/p>/gi;
  let pMatch: RegExpExecArray | null;
  while ((pMatch = pRegex.exec(ttml))) {
    const begin = pMatch.groups?.begin;
    const inner = pMatch.groups?.inner ?? "";
    if (!begin) continue;
    const text = inner
      .replace(/<[^>]+>/g, "")
      .replace(/\s+/g, " ")
      .trim();
    if (!text) continue;
    lines.push({
      time: begin,
      timeInMs: parseTtmlTime(begin),
      duration: 0,
      text,
    });
  }

  if (!lines.length) {
    const spanRegex =
      /<span[^>]*begin="(?<begin>[^"]+)"[^>]*>(?<text>[^<]*)<\/span>/gi;
    let match: RegExpExecArray | null;
    while ((match = spanRegex.exec(ttml))) {
      const { begin, text } = match.groups as { begin: string; text: string };
      if (!text.trim()) continue;
      lines.push({
        time: begin,
        timeInMs: parseTtmlTime(begin),
        duration: 0,
        text: text.trim(),
      });
    }
  }

  if (!lines.length) return [];

  lines.sort((a, b) => a.timeInMs - b.timeInMs);
  for (let i = 0; i < lines.length - 1; i++) {
    lines[i].duration = lines[i + 1].timeInMs - lines[i].timeInMs;
  }
  return lines;
}

export function ttmlToPlain(ttml: string): string {
  return ttml
    .replace(/<[^>]+>/g, "\n")
    .replace(/\n+/g, "\n")
    .trim();
}
