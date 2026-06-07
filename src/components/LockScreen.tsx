import { useCallback, useEffect, useState } from 'react';
import type { Track } from '../types/track';

type LockScreenPhase = 'entering' | 'visible' | 'exiting' | 'hidden';

type LockScreenProps = {
  track?: Track;
  onExit: () => void;
  onContextMenu?: (event: React.MouseEvent) => void;
};

const CLOCK_COLORS = {
  dark: {
    ring: 'rgba(255,255,255,0.18)',
    ringInner: 'rgba(255,255,255,0.06)',
    markerMajor: 'rgba(255,255,255,0.7)',
    markerMinor: 'rgba(255,255,255,0.3)',
    hourHand: 'rgba(255,255,255,0.9)',
    minuteHand: 'rgba(255,255,255,0.8)',
    secondHand: 'rgba(255,120,100,0.85)',
    center: 'rgba(255,255,255,0.9)',
  },
  light: {
    ring: 'rgba(0,0,0,0.14)',
    ringInner: 'rgba(0,0,0,0.05)',
    markerMajor: 'rgba(0,0,0,0.65)',
    markerMinor: 'rgba(0,0,0,0.25)',
    hourHand: 'rgba(0,0,0,0.85)',
    minuteHand: 'rgba(0,0,0,0.72)',
    secondHand: 'rgba(200,70,50,0.85)',
    center: 'rgba(0,0,0,0.85)',
  },
} as const;

function AnalogClock({ date, light }: { date: Date; light: boolean }) {
  const hours = date.getHours() % 12;
  const minutes = date.getMinutes();
  const seconds = date.getSeconds();
  const ms = date.getMilliseconds();

  const secondAngle = (seconds + ms / 1000) * 6;
  const minuteAngle = (minutes + seconds / 60) * 6;
  const hourAngle = (hours + minutes / 60) * 30;

  const cx = 70, cy = 70, r = 62;
  const c = CLOCK_COLORS[light ? 'light' : 'dark'];

  return (
    <svg
      className="lockscreen__analog"
      viewBox="0 0 140 140"
      width="140"
      height="140"
      aria-label="模拟时钟"
    >
      <circle cx={cx} cy={cy} r={r} fill="none" stroke={c.ring} strokeWidth="1.5" />
      <circle cx={cx} cy={cy} r={r - 3} fill="none" stroke={c.ringInner} strokeWidth="1" />

      {Array.from({ length: 12 }, (_, i) => {
        const angle = (i * 30 - 90) * (Math.PI / 180);
        const innerR = i % 3 === 0 ? r - 10 : r - 7;
        return (
          <line
            key={i}
            x1={cx + (r - 3) * Math.cos(angle)}
            y1={cy + (r - 3) * Math.sin(angle)}
            x2={cx + innerR * Math.cos(angle)}
            y2={cy + innerR * Math.sin(angle)}
            stroke={i % 3 === 0 ? c.markerMajor : c.markerMinor}
            strokeWidth={i % 3 === 0 ? 2 : 1}
            strokeLinecap="round"
          />
        );
      })}

      <line
        x1={cx} y1={cy}
        x2={cx + 30 * Math.cos((hourAngle - 90) * Math.PI / 180)}
        y2={cy + 30 * Math.sin((hourAngle - 90) * Math.PI / 180)}
        stroke={c.hourHand} strokeWidth="3.5" strokeLinecap="round"
      />
      <line
        x1={cx} y1={cy}
        x2={cx + 48 * Math.cos((minuteAngle - 90) * Math.PI / 180)}
        y2={cy + 48 * Math.sin((minuteAngle - 90) * Math.PI / 180)}
        stroke={c.minuteHand} strokeWidth="2.5" strokeLinecap="round"
      />
      <line
        x1={cx} y1={cy}
        x2={cx + 52 * Math.cos((secondAngle - 90) * Math.PI / 180)}
        y2={cy + 52 * Math.sin((secondAngle - 90) * Math.PI / 180)}
        stroke={c.secondHand} strokeWidth="1" strokeLinecap="round"
      />
      <circle cx={cx} cy={cy} r="3.5" fill={c.center} />
    </svg>
  );
}

function pad(n: number): string {
  return String(n).padStart(2, '0');
}

export function LockScreen({ track, onExit, onContextMenu }: LockScreenProps) {
  const [phase, setPhase] = useState<LockScreenPhase>('entering');
  const [date, setDate] = useState(new Date());
  const [light, setLight] = useState(
    () => window.matchMedia('(prefers-color-scheme: light)').matches,
  );

  // Watch system color scheme changes
  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: light)');
    const onChange = (e: MediaQueryListEvent) => setLight(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  // Smooth clock animation via rAF
  useEffect(() => {
    let raf = 0;
    const tick = () => {
      setDate(new Date());
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);

  // Enter: fade in after mount
  useEffect(() => {
    const id = window.setTimeout(() => setPhase('visible'), 60);
    return () => window.clearTimeout(id);
  }, []);

  // Exit handler
  const handleExit = useCallback(() => {
    if (phase !== 'visible') return;
    setPhase('exiting');
    window.setTimeout(onExit, 620);
  }, [phase, onExit]);

  // ESC to exit
  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        handleExit();
      }
    };
    document.addEventListener('keydown', handleKey);
    return () => document.removeEventListener('keydown', handleKey);
  }, [handleExit]);

  // Auto-exit when fullscreen is exited externally (e.g. browser ESC)
  useEffect(() => {
    const handleFullscreenChange = () => {
      if (!document.fullscreenElement && phase === 'visible') {
        handleExit();
      }
    };
    document.addEventListener('fullscreenchange', handleFullscreenChange);
    return () => document.removeEventListener('fullscreenchange', handleFullscreenChange);
  }, [handleExit, phase]);

  // Request fullscreen on mount
  useEffect(() => {
    if (document.fullscreenElement) return;
    document.documentElement.requestFullscreen().catch(() => {});
  }, []);

  const hh = pad(date.getHours());
  const mm = pad(date.getMinutes());
  const ss = pad(date.getSeconds());

  const hasTrack = Boolean(track);
  const coverUrl = track?.coverUrl
    ? new URL(track.coverUrl, window.location.href).href
    : undefined;

  return (
    <div
      className={`lockscreen lockscreen--${phase}${light ? ' lockscreen--light' : ''}`}
      role="presentation"
      onContextMenu={(e) => {
        e.preventDefault();
        e.stopPropagation();
        onContextMenu?.(e);
      }}
    >
      <div className="lockscreen__clock">
        <AnalogClock date={date} light={light} />
        <time className="lockscreen__digital" dateTime={date.toISOString()}>
          <span className="lockscreen__digital-hhmm">{hh}:{mm}</span>
          <span className="lockscreen__digital-ss">{ss}</span>
        </time>
      </div>

      <div className="lockscreen__track">
        {hasTrack ? (
          <>
            <div className="lockscreen__cover">
              {coverUrl ? (
                <img src={coverUrl} alt="" className="lockscreen__cover-img" />
              ) : (
                <div className="lockscreen__cover-placeholder" aria-hidden="true" />
              )}
            </div>
            <div className="lockscreen__meta">
              <span className="lockscreen__title">{track!.title}</span>
              <span className="lockscreen__artist">{track!.artist}</span>
            </div>
          </>
        ) : (
          <span className="lockscreen__empty">暂无播放</span>
        )}
      </div>
    </div>
  );
}
