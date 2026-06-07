import { useCallback, useEffect, useRef, useState } from 'react';
import { findCurrentLine, parseLrc, type LrcLine } from '../utils/parseLrc';

type LyricsProps = {
  lrcUrl: string | null | undefined;
  currentTime: number;
  onSeek?: (time: number) => void;
  revision?: number;
};

export function Lyrics({ lrcUrl, currentTime, onSeek, revision = 0 }: LyricsProps) {
  const [lines, setLines] = useState<LrcLine[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const activeRef = useRef<HTMLButtonElement>(null);
  const prevIndexRef = useRef(-1);
  const prevLrcUrlRef = useRef<string | undefined>(undefined);

  // ── Fetch and parse LRC ──────────────────────────────────────
  useEffect(() => {
    if (lrcUrl !== prevLrcUrlRef.current) {
      prevIndexRef.current = -1;
    }
    prevLrcUrlRef.current = lrcUrl ?? undefined;

    setLines([]);
    setError(false);

    if (!lrcUrl) return;

    setLoading(true);
    const separator = lrcUrl.includes('?') ? '&' : '?';
    fetch(`${lrcUrl}${separator}lyricsRevision=${revision}`, { cache: 'no-store' })
      .then(res => {
        if (!res.ok) throw new Error('not found');
        return res.text();
      })
      .then(raw => {
        const { lines: parsed } = parseLrc(raw);
        setLines(parsed);
        setLoading(false);
      })
      .catch(() => {
        setError(true);
        setLoading(false);
      });
  }, [lrcUrl, revision]);

  // ── Find current line ────────────────────────────────────────
  const currentIndex = findCurrentLine(lines, currentTime);

  // ── Auto-scroll to active line ───────────────────────────────
  useEffect(() => {
    if (currentIndex === prevIndexRef.current) return;
    prevIndexRef.current = currentIndex;

    if (activeRef.current && containerRef.current) {
      const container = containerRef.current;
      const el = activeRef.current;

      // Center the active line in the container
      const targetScroll =
        el.offsetTop - container.clientHeight / 2 + el.offsetHeight / 2;

      container.scrollTo({
        top: Math.max(0, targetScroll),
        behavior: 'smooth',
      });
    }
  }, [currentIndex]);

  const handleLineClick = useCallback(
    (time: number) => {
      onSeek?.(time);
    },
    [onSeek],
  );

  // ── Render ───────────────────────────────────────────────────

  if (!lrcUrl) return null;

  if (loading) {
    return (
      <div className="lyrics lyrics--empty">
        <span>歌词加载中…</span>
      </div>
    );
  }

  if (error || lines.length === 0) {
    return null; // silently hide if no lyrics
  }

  return (
    <div className="lyrics" ref={containerRef}>
      <div className="lyrics__spacer" />
      {lines.map((line, i) => {
        const isActive = i === currentIndex;
        const isPast = i < currentIndex;

        return (
          <button
            key={`${i}-${line.time}`}
            ref={isActive ? activeRef : undefined}
            className={
              'lyrics__line' +
              (isActive ? ' lyrics__line--active' : '') +
              (isPast ? ' lyrics__line--past' : '') +
              (!line.text ? ' lyrics__line--empty' : '')
            }
            onClick={() => handleLineClick(line.time)}
            type="button"
          >
            {line.text || '♪'}
          </button>
        );
      })}
      <div className="lyrics__spacer" />
    </div>
  );
}
