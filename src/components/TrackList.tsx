import { Music, Search, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import type { Track } from '../types/track';
import { formatTime } from '../utils/formatTime';

type TrackListProps = {
  tracks: Track[];
  currentIndex: number;
  onSelectTrack: (index: number) => void;
  onContextMenu?: (index: number, event: React.MouseEvent) => void;
};

export function TrackList({ tracks, currentIndex, onSelectTrack, onContextMenu }: TrackListProps) {
  const [query, setQuery] = useState('');
  const normalizedQuery = query.trim().toLocaleLowerCase();
  const filteredTracks = useMemo(
    () =>
      tracks
        .map((track, index) => ({ track, index }))
        .filter(({ track }) => {
          if (!normalizedQuery) return true;
          return `${track.title} ${track.artist}`.toLocaleLowerCase().includes(normalizedQuery);
        }),
    [normalizedQuery, tracks],
  );

  return (
    <section className="queue" aria-label="播放队列">
      <div className="queue__header">
        <h2>播放队列</h2>
        <span>{normalizedQuery ? `${filteredTracks.length} / ${tracks.length}` : `${tracks.length} 首`}</span>
      </div>

      {tracks.length === 0 ? (
        <div className="queue__empty">
          <Music aria-hidden="true" size={28} />
          <span>还没有音乐</span>
        </div>
      ) : (
        <>
          <div className="queue-search">
            <Search aria-hidden="true" size={16} />
            <input
              type="search"
              value={query}
              placeholder="搜索歌曲或歌手"
              aria-label="搜索播放队列"
              onChange={(event) => setQuery(event.target.value)}
            />
            {query && (
              <button type="button" aria-label="清除搜索" onClick={() => setQuery('')}>
                <X aria-hidden="true" size={15} />
              </button>
            )}
          </div>

          {filteredTracks.length === 0 ? (
            <div className="queue__empty queue__empty--search">
              <Search aria-hidden="true" size={24} />
              <span>没有匹配的歌曲</span>
            </div>
          ) : (
            <ol className="queue__list">
              {filteredTracks.map(({ track, index }) => (
                <li key={track.id}>
                  <button
                    className={`queue__item${index === currentIndex ? ' is-active' : ''}`}
                    type="button"
                    onClick={() => onSelectTrack(index)}
                    onContextMenu={onContextMenu ? (event) => onContextMenu(index, event) : undefined}
                  >
                    <span className="queue__index">{String(index + 1).padStart(2, '0')}</span>
                    <span className="queue__meta">
                      <span>{track.title}</span>
                      <small>{track.artist}</small>
                    </span>
                    <span className="queue__duration">{formatTime(track.duration)}</span>
                  </button>
                </li>
              ))}
            </ol>
          )}
        </>
      )}
    </section>
  );
}
