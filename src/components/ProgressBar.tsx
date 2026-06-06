import type { CSSProperties } from 'react';
import { formatTime } from '../utils/formatTime';

type ProgressBarProps = {
  currentTime: number;
  duration: number;
  onSeek: (time: number) => void;
};

export function ProgressBar({ currentTime, duration, onSeek }: ProgressBarProps) {
  const progress = duration > 0 ? (currentTime / duration) * 100 : 0;

  return (
    <div className="progress">
      <div className="progress__times">
        <span>{formatTime(currentTime)}</span>
        <span>{formatTime(duration)}</span>
      </div>
      <input
        className="progress__range"
        type="range"
        min="0"
        max={duration || 0}
        step="0.1"
        value={duration ? Math.min(currentTime, duration) : 0}
        onChange={(event) => onSeek(Number(event.target.value))}
        aria-label="播放进度"
        style={{ '--progress': `${progress}%` } as CSSProperties}
        disabled={!duration}
      />
    </div>
  );
}
