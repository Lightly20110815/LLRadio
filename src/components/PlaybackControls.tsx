import { LoaderCircle, Pause, Play, SkipBack, SkipForward } from 'lucide-react';
import { IconButton } from './IconButton';

type PlaybackControlsProps = {
  isPlaying: boolean;
  isPlaybackPending: boolean;
  hasTrack: boolean;
  canGoPrevious: boolean;
  canGoNext: boolean;
  onTogglePlay: () => void;
  onPrevious: () => void;
  onNext: () => void;
};

export function PlaybackControls({
  isPlaying,
  isPlaybackPending,
  hasTrack,
  canGoPrevious,
  canGoNext,
  onTogglePlay,
  onPrevious,
  onNext,
}: PlaybackControlsProps) {
  const playLabel = isPlaybackPending ? '正在播放' : isPlaying ? '暂停' : '播放';

  return (
    <div className="controls" aria-label="播放控制">
      <IconButton label="上一首" onClick={onPrevious} disabled={!canGoPrevious}>
        <SkipBack aria-hidden="true" size={22} />
      </IconButton>
      <IconButton label={playLabel} variant="primary" onClick={onTogglePlay} disabled={!hasTrack}>
        {isPlaybackPending ? (
          <LoaderCircle aria-hidden="true" className="icon-spin" size={30} />
        ) : isPlaying ? (
          <Pause aria-hidden="true" size={30} />
        ) : (
          <Play aria-hidden="true" size={30} />
        )}
      </IconButton>
      <IconButton label="下一首" onClick={onNext} disabled={!canGoNext}>
        <SkipForward aria-hidden="true" size={22} />
      </IconButton>
    </div>
  );
}
