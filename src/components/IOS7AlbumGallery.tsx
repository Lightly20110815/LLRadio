import { memo, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent } from 'react';
import type { CoverFlowAlbum } from './CoverFlow';
import { TrackArtwork } from './TrackArtwork';

type IOS7AlbumGalleryProps = {
  albums: CoverFlowAlbum[];
  activeAlbumIndex: number;
  currentTrackIndex: number;
  onFocusAlbum: (index: number) => void;
  onSelectTrack: (index: number) => void;
  onClose: () => void;
};

type GalleryCardStyle = CSSProperties & {
  '--gallery-x': string;
  '--gallery-z': string;
  '--gallery-rotation': string;
  '--gallery-scale': number;
  '--gallery-opacity': number;
  '--gallery-layer': number;
};

const VISIBLE_ALBUM_RADIUS = 4;
const SWIPE_THRESHOLD = 44;

export const IOS7AlbumGallery = memo(function IOS7AlbumGallery({
  albums,
  activeAlbumIndex,
  currentTrackIndex,
  onFocusAlbum,
  onSelectTrack,
  onClose,
}: IOS7AlbumGalleryProps) {
  const pointerStartXRef = useRef<number | null>(null);
  const suppressClickRef = useRef(false);
  const [dragOffset, setDragOffset] = useState(0);
  const safeActiveAlbumIndex = albums.length === 0
    ? 0
    : Math.min(Math.max(activeAlbumIndex, 0), albums.length - 1);
  const activeAlbum = albums[safeActiveAlbumIndex];
  const firstVisibleAlbumIndex = Math.max(0, safeActiveAlbumIndex - VISIBLE_ALBUM_RADIUS);
  const visibleAlbums = albums.slice(
    firstVisibleAlbumIndex,
    safeActiveAlbumIndex + VISIBLE_ALBUM_RADIUS + 1,
  );

  const finishSwipe = (event: ReactPointerEvent<HTMLElement>) => {
    const startX = pointerStartXRef.current;
    pointerStartXRef.current = null;
    setDragOffset(0);

    if (startX === null) return;

    const distance = event.clientX - startX;
    if (Math.abs(distance) < SWIPE_THRESHOLD) return;

    const nextIndex = Math.min(
      Math.max(safeActiveAlbumIndex + (distance < 0 ? 1 : -1), 0),
      albums.length - 1,
    );
    onFocusAlbum(nextIndex);
  };

  if (!activeAlbum) {
    return (
      <section className="ios7-gallery" aria-label="iOS 7 横屏专辑画廊">
        <div className="ios7-gallery__empty">暂无专辑</div>
      </section>
    );
  }

  return (
    <section
      className={`ios7-gallery${dragOffset !== 0 ? ' is-dragging' : ''}`}
      aria-label="iOS 7 横屏专辑画廊"
      style={{ '--gallery-drag': `${dragOffset}px` } as CSSProperties}
      onDragStart={(event) => event.preventDefault()}
      onPointerDown={(event) => {
        if (event.pointerType === 'mouse' && event.button !== 0) return;
        if ((event.target as HTMLElement).closest('.ios7-gallery__header, .ios7-gallery__details')) return;
        pointerStartXRef.current = event.clientX;
        suppressClickRef.current = false;
      }}
      onPointerMove={(event) => {
        if (pointerStartXRef.current === null) return;
        const nextDragOffset = event.clientX - pointerStartXRef.current;
        if (Math.abs(nextDragOffset) >= SWIPE_THRESHOLD) suppressClickRef.current = true;
        setDragOffset(Math.max(-100, Math.min(100, nextDragOffset)));
      }}
      onPointerUp={finishSwipe}
      onPointerCancel={() => {
        pointerStartXRef.current = null;
        setDragOffset(0);
      }}
    >
      <header className="ios7-gallery__header">
        <span>专辑</span>
        <strong>横屏画廊</strong>
        <small>左右滑动浏览</small>
        <button type="button" onClick={onClose}>完成</button>
      </header>

      <div
        className="ios7-gallery__stage"
        onClick={(event) => {
          if ((event.target as HTMLElement).closest('.ios7-gallery__card')) return;

          const nextIndex = Math.min(
            Math.max(
              safeActiveAlbumIndex + (event.clientX < window.innerWidth / 2 ? -1 : 1),
              0,
            ),
            albums.length - 1,
          );
          onFocusAlbum(nextIndex);
        }}
      >
        {visibleAlbums.map((album, visibleIndex) => {
          const index = firstVisibleAlbumIndex + visibleIndex;
          const offset = index - safeActiveAlbumIndex;
          const distance = Math.abs(offset);
          const sideOffset = offset === 0
            ? '0px'
            : `${Math.sign(offset) * (32 + Math.max(0, distance - 1) * 17)}vw`;
          const isActive = offset === 0;

          return (
            <button
              key={album.key}
              className={`ios7-gallery__card${isActive ? ' is-active' : ''}`}
              style={{
                '--gallery-x': sideOffset,
                '--gallery-z': `${distance * -80}px`,
                '--gallery-rotation': `${Math.sign(offset) * -12}deg`,
                '--gallery-scale': isActive ? 1 : Math.max(0.66, 0.86 - distance * 0.055),
                '--gallery-opacity': Math.max(0, 1 - distance * 0.17),
                '--gallery-layer': albums.length - distance,
              } as GalleryCardStyle}
              type="button"
              aria-label={isActive ? `播放专辑 ${album.title}` : `查看专辑 ${album.title}`}
              aria-current={isActive ? 'true' : undefined}
              tabIndex={isActive ? 0 : -1}
              onClick={() => {
                if (suppressClickRef.current) {
                  suppressClickRef.current = false;
                  return;
                }
                if (isActive) {
                  const currentAlbumTrack = album.tracks.find(({ index: trackIndex }) => trackIndex === currentTrackIndex);
                  onSelectTrack(currentAlbumTrack?.index ?? album.tracks[0].index);
                } else {
                  onFocusAlbum(index);
                }
              }}
            >
              <span className="ios7-gallery__artwork">
                <TrackArtwork
                  seed={album.key}
                  title={album.title}
                  coverUrl={album.coverUrl ?? undefined}
                />
              </span>
            </button>
          );
        })}
      </div>

      <div className="ios7-gallery__details">
        <div className="ios7-gallery__album-copy">
          <strong>{activeAlbum.title}</strong>
          <span>{activeAlbum.artist}</span>
        </div>

        <ol className="ios7-gallery__tracks" aria-label={`${activeAlbum.title} 曲目`}>
          {activeAlbum.tracks.map(({ track, index }, trackNumber) => (
            <li key={track.id}>
              <button
                className={index === currentTrackIndex ? 'is-current' : ''}
                type="button"
                aria-current={index === currentTrackIndex ? 'true' : undefined}
                onClick={() => onSelectTrack(index)}
              >
                <span>{String(trackNumber + 1).padStart(2, '0')}</span>
                <strong>{track.title}</strong>
              </button>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
});
