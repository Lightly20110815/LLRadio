import { memo, useEffect, useState, type CSSProperties } from 'react';
import type { Track } from '../types/track';
import { TrackArtwork } from './TrackArtwork';

export type CoverFlowAlbumTrack = {
  track: Track;
  index: number;
};

export type CoverFlowAlbum = {
  key: string;
  title: string;
  artist: string;
  coverUrl?: string | null;
  tracks: CoverFlowAlbumTrack[];
};

type CoverFlowProps = {
  albums: CoverFlowAlbum[];
  activeAlbumIndex: number;
  currentTrackIndex: number;
  onFocusAlbum: (index: number) => void;
  onSelectTrack: (index: number) => void;
  snapping?: boolean;
};

type CoverStyle = CSSProperties & {
  '--cover-x': string;
  '--cover-z-offset': string;
  '--cover-rotation': string;
  '--cover-scale': number;
  '--cover-opacity': number;
  '--cover-z': number;
};

const VISIBLE_ALBUM_RADIUS = 3;

export const CoverFlow = memo(function CoverFlow({
  albums,
  activeAlbumIndex,
  currentTrackIndex,
  onFocusAlbum,
  onSelectTrack,
  snapping = false,
}: CoverFlowProps) {
  const [openAlbumKey, setOpenAlbumKey] = useState<string | null>(null);
  const safeActiveAlbumIndex = albums.length === 0
    ? 0
    : Math.min(Math.max(activeAlbumIndex, 0), albums.length - 1);
  const openAlbum = openAlbumKey
    ? albums.find(album => album.key === openAlbumKey)
    : undefined;
  const firstVisibleAlbumIndex = Math.max(0, safeActiveAlbumIndex - VISIBLE_ALBUM_RADIUS);
  const visibleAlbums = albums.slice(
    firstVisibleAlbumIndex,
    safeActiveAlbumIndex + VISIBLE_ALBUM_RADIUS + 1,
  );

  useEffect(() => {
    const activeAlbumKey = albums[safeActiveAlbumIndex]?.key;
    if (openAlbumKey && (!albums.some(album => album.key === openAlbumKey) || openAlbumKey !== activeAlbumKey)) {
      setOpenAlbumKey(null);
    }
  }, [albums, openAlbumKey, safeActiveAlbumIndex]);

  if (albums.length === 0) {
    return (
      <section className={`cover-flow${snapping ? ' cover-flow--snapping' : ''}`} aria-label="iPod Cover Flow">
        <div className="cover-flow__empty">暂无封面</div>
      </section>
    );
  }

  return (
    <section
      className={`cover-flow${snapping ? ' cover-flow--snapping' : ''}`}
      aria-label="iPod Cover Flow"
      onClick={(event) => {
        if (openAlbumKey && !(event.target as HTMLElement).closest('.cover-flow__item')) {
          setOpenAlbumKey(null);
        }
      }}
      onDragStart={(event) => event.preventDefault()}
      onKeyDown={(event) => {
        if (event.key === 'Escape') setOpenAlbumKey(null);
      }}
    >
      <div className="cover-flow__rail">
        {visibleAlbums.map((album, visibleIndex) => {
          const index = firstVisibleAlbumIndex + visibleIndex;
          const offset = index - safeActiveAlbumIndex;
          const distance = Math.abs(offset);
          const sideOffset = offset === 0
            ? 0
            : Math.sign(offset) * (240 + Math.max(0, distance - 1) * 72);
          const isActive = offset === 0;
          const isOpen = openAlbum?.key === album.key;

          return (
            <div
              key={album.key}
              className={
                `cover-flow__item${isActive ? ' is-active' : ''}` +
                (isOpen ? ' is-open' : '')
              }
              style={{
                '--cover-x': `${sideOffset}px`,
                '--cover-z-offset': `${distance * -68}px`,
                '--cover-rotation': `${Math.sign(offset) * -66}deg`,
                '--cover-scale': isActive ? 1 : Math.max(0.8, 0.92 - distance * 0.025),
                '--cover-opacity': Math.max(0, 1 - distance * 0.13),
                '--cover-z': albums.length - distance,
              } as CoverStyle}
            >
              <div className="cover-flow__card">
                <button
                  className="cover-flow__face cover-flow__face--front"
                  type="button"
                  aria-label={isActive ? `打开专辑 ${album.title}` : `切换到专辑 ${album.title}`}
                  aria-current={isActive ? 'true' : undefined}
                  aria-expanded={isActive ? isOpen : undefined}
                  tabIndex={-1}
                  onClick={() => {
                    if (isActive) {
                      setOpenAlbumKey(isOpen ? null : album.key);
                    } else {
                      onFocusAlbum(index);
                    }
                  }}
                >
                  <TrackArtwork
                    seed={album.key}
                    title={album.title}
                    coverUrl={album.coverUrl ?? undefined}
                  />
                </button>

                <div
                  className="cover-flow__face cover-flow__face--back"
                  aria-hidden={!isOpen}
                  onClick={(event) => {
                    if (!(event.target as HTMLElement).closest('button')) {
                      setOpenAlbumKey(null);
                    }
                  }}
                >
                  <button
                    className="cover-flow__album-header"
                    type="button"
                    onClick={() => setOpenAlbumKey(null)}
                    tabIndex={-1}
                    aria-label={`返回 ${album.title} 封面`}
                  >
                    <strong>{album.title}</strong>
                    <span>{album.artist}</span>
                  </button>

                  <ol className="cover-flow__track-list">
                    {album.tracks.map(({ track, index: trackIndex }, trackNumber) => (
                      <li key={track.id} className="cover-flow__track-item">
                        <button
                          className={
                            `cover-flow__track-button${trackIndex === currentTrackIndex ? ' is-current' : ''}`
                          }
                          type="button"
                          tabIndex={-1}
                          aria-current={trackIndex === currentTrackIndex ? 'true' : undefined}
                          onClick={() => {
                            onSelectTrack(trackIndex);
                            setOpenAlbumKey(null);
                          }}
                        >
                          <span className="cover-flow__track-index">
                            {String(trackNumber + 1).padStart(2, '0')}
                          </span>
                          <span className="cover-flow__track-copy">
                            <span className="cover-flow__track-title">{track.title}</span>
                            <span className="cover-flow__track-artist">{track.artist}</span>
                          </span>
                        </button>
                      </li>
                    ))}
                  </ol>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
});
