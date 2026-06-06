export type LrcLine = {
  time: number; // seconds
  text: string;
};

export type LrcMeta = {
  title?: string;
  artist?: string;
  album?: string;
  offset?: number; // ms
};

export type LrcData = {
  meta: LrcMeta;
  lines: LrcLine[];
};

/**
 * Parse LRC format into structured data.
 *
 * Supported:
 *   [mm:ss.xx] text
 *   [mm:ss.xxx] text
 *   [mm:ss] text
 *   Multiple timestamps per line: [00:01.00][00:05.00] text
 *   Metadata tags: [ti:Title] [ar:Artist] [al:Album] [offset:+/-ms]
 */
export function parseLrc(raw: string): LrcData {
  const meta: LrcMeta = {};
  const lines: LrcLine[] = [];

  for (const rawLine of raw.split('\n')) {
    const line = rawLine.trim();
    if (!line) continue;

    // ── Metadata tags ──────────────────────────────────────────
    const metaMatch = line.match(/^\[(\w+):(.+)\]$/);
    if (metaMatch) {
      const [, key, value] = metaMatch;
      const v = value.trim();
      switch (key.toLowerCase()) {
        case 'ti': meta.title = v; break;
        case 'ar': meta.artist = v; break;
        case 'al': meta.album = v; break;
        case 'offset': meta.offset = parseInt(v, 10) || 0; break;
      }
      continue;
    }

    // ── Timed lines ────────────────────────────────────────────
    const timeRegex = /\[(\d{1,3}):(\d{2})(?:[.:])(\d{2,3})?\]/g;
    const timestamps: number[] = [];
    let match: RegExpExecArray | null;
    let lastIndex = 0;

    while ((match = timeRegex.exec(line)) !== null) {
      const minutes = parseInt(match[1], 10);
      const seconds = parseInt(match[2], 10);
      let fraction = 0;
      if (match[3]) {
        const raw = match[3];
        // 2-digit = centiseconds, 3-digit = milliseconds
        fraction = raw.length === 3
          ? parseInt(raw, 10) / 1000
          : parseInt(raw, 10) / 100;
      }
      timestamps.push(minutes * 60 + seconds + fraction);
      lastIndex = match.index + match[0].length;
    }

    if (timestamps.length === 0) continue;

    const text = line.slice(lastIndex).trim();
    // Allow empty lines (instrumental breaks) — they show as blank

    for (const time of timestamps) {
      lines.push({ time, text });
    }
  }

  // Sort by time
  lines.sort((a, b) => a.time - b.time);

  // Apply offset
  if (meta.offset) {
    const offsetSec = meta.offset / 1000;
    for (const line of lines) {
      line.time = Math.max(0, line.time + offsetSec);
    }
  }

  return { meta, lines };
}

/**
 * Find the index of the current line based on playback time.
 * Returns -1 if before the first line.
 */
export function findCurrentLine(lines: LrcLine[], currentTime: number): number {
  if (lines.length === 0) return -1;

  // Binary search for the last line where time <= currentTime
  let lo = 0;
  let hi = lines.length - 1;
  let result = -1;

  while (lo <= hi) {
    const mid = (lo + hi) >>> 1;
    if (lines[mid].time <= currentTime) {
      result = mid;
      lo = mid + 1;
    } else {
      hi = mid - 1;
    }
  }

  return result;
}
