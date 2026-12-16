export type SyncedLine = {
  time: string;
  timeInMs: number;
  duration: number;
  text: string;
};

interface LRC {
  lines: SyncedLine[];
}

const tagRegex = /^\[(?<tag>\w+):\s*(?<value>.+?)\s*\]$/;
const timestampRegex = /^\[(?<minutes>\d+):(?<seconds>\d+)\.(?<centiseconds>\d+)\]/m;
const wordRegex = /<(?<minutes>\d+):(?<seconds>\d+)\.(?<centiseconds>\d+)> *(?<word>\w+)/g;

export function parseLrc(text: string): LRC {
  const lrc: LRC = { lines: [] };
  let offset = 0;

  for (let line of text.split("\n")) {
    line = line.trim();
    if (!line.startsWith("[")) continue;

    const timestamps: { time: string; timeInMs: number }[] = [];
    let match: Record<string, string> | undefined;
    while ((match = line.match(timestampRegex)?.groups)) {
      const { minutes, seconds, centiseconds } = match;
      const milliseconds = centiseconds.padEnd(3, "0");
      const timeInMs =
        parseInt(minutes) * 60 * 1000 +
        parseInt(seconds) * 1000 +
        parseInt(milliseconds);
      timestamps.push({
        time: `${minutes}:${seconds}:${centiseconds}`,
        timeInMs,
      });
      line = line.replace(timestampRegex, "");
    }

    if (!timestamps.length) {
      const tag = line.match(tagRegex)?.groups;
      if (tag?.tag === "offset") {
        offset = parseInt(tag.value);
      }
      continue;
    }

    let textContent = line.trim();
    const words = Array.from(textContent.matchAll(wordRegex), ({ groups }) => {
      const { minutes, seconds, centiseconds, word } = groups!;
      const milliseconds = centiseconds.padEnd(3, "0");
      const timeInMs =
        parseInt(minutes) * 60 * 1000 +
        parseInt(seconds) * 1000 +
        parseInt(milliseconds);
      return { timeInMs, word };
    });

    if (words.length) {
      textContent = words.map(({ word }) => word).join(" ");
    }

    for (const { time, timeInMs } of timestamps) {
      lrc.lines.push({ time, timeInMs, text: textContent, duration: Infinity });
    }
  }

  lrc.lines.sort((a, b) => a.timeInMs - b.timeInMs);
  for (let i = 0; i < lrc.lines.length; i++) {
    const current = lrc.lines[i];
    const next = lrc.lines[i + 1];
    current.timeInMs += offset;
    if (next) current.duration = next.timeInMs - current.timeInMs;
  }

  const first = lrc.lines[0];
  if (first && first.timeInMs > 300) {
    lrc.lines.unshift({
      time: "00:00:00",
      timeInMs: 0,
      duration: first.timeInMs,
      text: "",
    });
  }

  return lrc;
}

export function linesToPlainText(lines: SyncedLine[]): string {
  return lines
    .map((l) => l.text)
    .filter(Boolean)
    .join("\n");
}
