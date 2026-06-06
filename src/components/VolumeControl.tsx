import { Volume2, VolumeX } from 'lucide-react';
import { IconButton } from './IconButton';

type VolumeControlProps = {
  volume: number;
  isMuted: boolean;
  onVolumeChange: (volume: number) => void;
  onToggleMute: () => void;
};

export function VolumeControl({ volume, isMuted, onVolumeChange, onToggleMute }: VolumeControlProps) {
  const displayedVolume = isMuted ? 0 : volume;
  const label = isMuted ? '取消静音' : '静音';

  return (
    <div className="volume-control">
      <IconButton label={label} onClick={onToggleMute}>
        {isMuted || volume === 0 ? <VolumeX aria-hidden="true" size={19} /> : <Volume2 aria-hidden="true" size={19} />}
      </IconButton>
      <input
        className="volume-control__range"
        type="range"
        min="0"
        max="1"
        step="0.01"
        value={displayedVolume}
        aria-label="音量"
        onChange={(event) => onVolumeChange(Number(event.target.value))}
      />
      <span>{Math.round(displayedVolume * 100)}%</span>
    </div>
  );
}
