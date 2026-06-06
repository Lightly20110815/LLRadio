type NowPlayingStatusProps = {
  hasTrack: boolean;
  isPlaying: boolean;
  isPending: boolean;
};

/**
 * Eyebrow status above the track title. Reflects the real player state
 * instead of always claiming "正在播放". The equalizer only appears while
 * audio is playing or buffering (where motion gives it meaning); idle and
 * paused states show a calm dot instead of a static, glitchy-looking bar set.
 */
export function NowPlayingStatus({ hasTrack, isPlaying, isPending }: NowPlayingStatusProps) {
  let label: string;
  let state: 'idle' | 'pending' | 'paused' | 'playing';

  if (!hasTrack) {
    label = '准备就绪';
    state = 'idle';
  } else if (isPending) {
    label = '缓冲中';
    state = 'pending';
  } else if (isPlaying) {
    label = '正在播放';
    state = 'playing';
  } else {
    label = '已暂停';
    state = 'paused';
  }

  const animated = state === 'playing' || state === 'pending';

  return (
    <p className={`now-playing-status now-playing-status--${state}`}>
      {animated ? (
        <span className="now-playing-status__eq" aria-hidden="true">
          <span />
          <span />
          <span />
          <span />
        </span>
      ) : (
        <span className="now-playing-status__dot" aria-hidden="true" />
      )}
      <span className="now-playing-status__label">{label}</span>
    </p>
  );
}
