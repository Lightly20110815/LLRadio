import { ChevronDown, GalleryHorizontal, ListMusic, Monitor, Music2, Palette, Pause, Play, Repeat, Repeat1, RotateCcw, RotateCw, SkipBack, SkipForward, Smartphone, Trash2, Volume2, VolumeX } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ContextMenu, type ContextMenuItem } from './components/ContextMenu';
import { CoverFlow, type CoverFlowAlbum } from './components/CoverFlow';
import { IconButton } from './components/IconButton';
import { IOS7AlbumGallery } from './components/IOS7AlbumGallery';
import { LockScreen } from './components/LockScreen';
import { Lyrics } from './components/Lyrics';
import { PlaybackControls } from './components/PlaybackControls';
import { ProgressBar } from './components/ProgressBar';
import { TrackArtwork } from './components/TrackArtwork';
import { TrackList } from './components/TrackList';
import { useAudioPlayer } from './hooks/useAudioPlayer';
import { useKeyboardShortcuts } from './hooks/useKeyboardShortcuts';
import type { Track } from './types/track';
import logo from './assets/logo.svg';

type ContextMenuState =
  | { x: number; y: number; target: 'track'; trackIndex: number }
  | { x: number; y: number; target: 'player' };

type LyricsPhase = 'hidden' | 'entering' | 'visible' | 'exiting';
type ArtworkPhase = 'idle' | 'out' | 'in';
type CoverFlowPhase = 'hidden' | 'entering' | 'visible' | 'exiting';
type VisualStyle = 'classic' | 'apple-music';

const VISUAL_STYLE_STORAGE_KEY = 'llradio-visual-style';
const LANDSCAPE_GALLERY_STORAGE_KEY = 'llradio-ios7-landscape-gallery';

function getInitialVisualStyle(): VisualStyle {
  try {
    return window.localStorage.getItem(VISUAL_STYLE_STORAGE_KEY) === 'classic'
      ? 'classic'
      : 'apple-music';
  } catch {
    return 'apple-music';
  }
}

function getInitialLandscapeGalleryEnabled(): boolean {
  try {
    return window.localStorage.getItem(LANDSCAPE_GALLERY_STORAGE_KEY) !== 'disabled';
  } catch {
    return true;
  }
}

function getCoverFlowAlbumKey(track: Track): string {
  const album = track.album?.trim();
  if (!album) return `track:${track.id}`;
  return `album:${album.toLocaleLowerCase()}`;
}

function VolumeSlider({ volume, isMuted, onVolumeChange, onToggleMute }: {
  volume: number;
  isMuted: boolean;
  onVolumeChange: (v: number) => void;
  onToggleMute: () => void;
}) {
  const displayed = isMuted ? 0 : volume;
  return (
    <div className="context-menu__volume">
      <button
        type="button"
        className="context-menu__volume-btn"
        onClick={(e) => { e.stopPropagation(); onToggleMute(); }}
        aria-label={isMuted ? '取消静音' : '静音'}
      >
        {isMuted || volume === 0 ? <VolumeX size={14} /> : <Volume2 size={14} />}
      </button>
      <input
        className="context-menu__volume-range"
        type="range"
        min="0"
        max="1"
        step="0.01"
        value={displayed}
        aria-label="音量"
        onClick={(e) => e.stopPropagation()}
        onChange={(e) => onVolumeChange(Number(e.target.value))}
      />
      <span className="context-menu__volume-pct">{Math.round(displayed * 100)}%</span>
    </div>
  );
}

function App() {
  const player = useAudioPlayer();
  const currentTitle = player.currentTrack?.title ?? 'LLRadio';
  const currentArtist = player.currentTrack?.artist ?? '本地音乐播放站';
  const hasTrack = Boolean(player.currentTrack);
  const hasLyrics = Boolean(player.currentTrack?.lrcUrl);
  const [lyricsEnabled, setLyricsEnabled] = useState(true);
  const lyricsVisible = hasLyrics && lyricsEnabled;
  const [lyricsPhase, setLyricsPhase] = useState<LyricsPhase>(lyricsVisible ? 'visible' : 'hidden');
  const [displayedArtworkTrack, setDisplayedArtworkTrack] = useState<Track | undefined>(player.currentTrack);
  const [artworkPhase, setArtworkPhase] = useState<ArtworkPhase>('idle');
  const [desktopCoverFlowEnabled, setDesktopCoverFlowEnabled] = useState(false);
  const [isDesktopPointer, setIsDesktopPointer] = useState(false);
  const [isMobileLandscape, setIsMobileLandscape] = useState(false);
  const [landscapeGalleryPreviewEnabled, setLandscapeGalleryPreviewEnabled] = useState(false);
  const [sidebarExpanded, setSidebarExpanded] = useState(true);
  const isMobile = !isDesktopPointer;
  const [coverFlowPhase, setCoverFlowPhase] = useState<CoverFlowPhase>('hidden');
  const [coverFlowFocusedAlbumKey, setCoverFlowFocusedAlbumKey] = useState<string | null>(null);
  const [lockScreenActive, setLockScreenActive] = useState(false);
  const [visualStyle, setVisualStyle] = useState<VisualStyle>(getInitialVisualStyle);
  const [landscapeGalleryEnabled, setLandscapeGalleryEnabled] = useState(getInitialLandscapeGalleryEnabled);
  const displayedArtworkIdRef = useRef(player.currentTrack?.id);
  const coverFlowWheelTimerRef = useRef(0);
  const coverFlowWheelDirRef = useRef(0);
  const coverFlowIdleTimerRef = useRef(0);
  const coverFlowSnappingRef = useRef(false);
  const [coverFlowSnapping, setCoverFlowSnapping] = useState(false);
  const coverFlowPreloadRef = useRef<HTMLImageElement[]>([]);
  const lyricsMounted = lyricsPhase !== 'hidden';
  const coverFlowRequested = desktopCoverFlowEnabled;
  const coverFlowActive = coverFlowPhase !== 'hidden';
  const landscapeGalleryActive =
    (landscapeGalleryPreviewEnabled || (isMobileLandscape && landscapeGalleryEnabled)) &&
    !coverFlowActive;
  const immersiveGalleryActive = coverFlowActive || landscapeGalleryActive;
  const lyricsAnimationActive = lyricsMounted && !immersiveGalleryActive;
  const lyricsLayoutActive =
    (lyricsPhase === 'entering' || lyricsPhase === 'visible') && !immersiveGalleryActive;
  const appleMusicStyleEnabled = visualStyle === 'apple-music';
  const coverFlowAlbums = useMemo<CoverFlowAlbum[]>(() => {
    const albumByKey = new Map<string, CoverFlowAlbum>();

    player.tracks.forEach((track, index) => {
      const key = getCoverFlowAlbumKey(track);
      const existingAlbum = albumByKey.get(key);

      if (existingAlbum) {
        existingAlbum.tracks.push({ track, index });
        if (!existingAlbum.coverUrl && track.coverUrl) existingAlbum.coverUrl = track.coverUrl;
        return;
      }

      albumByKey.set(key, {
        key,
        title: track.album?.trim() || track.title,
        artist: track.artist,
        coverUrl: track.coverUrl,
        tracks: [{ track, index }],
      });
    });

    return Array.from(albumByKey.values());
  }, [player.tracks]);
  const currentCoverFlowAlbumKey = player.currentTrack ? getCoverFlowAlbumKey(player.currentTrack) : null;
  const activeCoverFlowAlbumKey = coverFlowFocusedAlbumKey ?? currentCoverFlowAlbumKey;
  const activeCoverFlowAlbumIndex = Math.max(
    0,
    coverFlowAlbums.findIndex(album => album.key === activeCoverFlowAlbumKey),
  );

  const focusCoverFlowAlbumAt = useCallback((albumIndex: number) => {
    const album = coverFlowAlbums[albumIndex];
    if (album) setCoverFlowFocusedAlbumKey(album.key);
  }, [coverFlowAlbums]);

  const moveCoverFlowAlbum = useCallback((delta: number) => {
    if (coverFlowAlbums.length === 0) return;

    setCoverFlowFocusedAlbumKey((focusedAlbumKey) => {
      const key = focusedAlbumKey ?? currentCoverFlowAlbumKey;
      const index = coverFlowAlbums.findIndex(album => album.key === key);
      const currentAlbumIndex = index >= 0 ? index : activeCoverFlowAlbumIndex;
      const nextAlbumIndex = Math.min(
        Math.max(currentAlbumIndex + delta, 0),
        coverFlowAlbums.length - 1,
      );

      return coverFlowAlbums[nextAlbumIndex]?.key ?? focusedAlbumKey;
    });
  }, [activeCoverFlowAlbumIndex, coverFlowAlbums, currentCoverFlowAlbumKey]);

  useEffect(() => {
    if (coverFlowFocusedAlbumKey && !coverFlowAlbums.some(album => album.key === coverFlowFocusedAlbumKey)) {
      setCoverFlowFocusedAlbumKey(null);
    }
  }, [coverFlowAlbums, coverFlowFocusedAlbumKey]);

  useEffect(() => {
    const nearbyAlbums = coverFlowAlbums.slice(
      Math.max(0, activeCoverFlowAlbumIndex - 3),
      activeCoverFlowAlbumIndex + 4,
    );

    coverFlowPreloadRef.current = nearbyAlbums.flatMap((album) => {
      if (!album.coverUrl) return [];
      const image = new Image();
      image.decoding = 'async';
      image.src = album.coverUrl;
      image.decode?.().catch(() => {});
      return [image];
    });
  }, [activeCoverFlowAlbumIndex, coverFlowAlbums]);

  useEffect(() => {
    const desktopQuery = window.matchMedia('(hover: hover) and (pointer: fine)');
    const mobileLandscapeQuery = window.matchMedia('(orientation: landscape) and (max-width: 1024px)');
    const syncDeviceState = () => {
      setIsDesktopPointer(desktopQuery.matches);
      setIsMobileLandscape(mobileLandscapeQuery.matches);
    };

    syncDeviceState();
    desktopQuery.addEventListener('change', syncDeviceState);
    mobileLandscapeQuery.addEventListener('change', syncDeviceState);

    return () => {
      desktopQuery.removeEventListener('change', syncDeviceState);
      mobileLandscapeQuery.removeEventListener('change', syncDeviceState);
    };
  }, []);

  useEffect(() => {
    document.documentElement.dataset.visualStyle = visualStyle;

    try {
      window.localStorage.setItem(VISUAL_STYLE_STORAGE_KEY, visualStyle);
    } catch {
      // Theme switching still works when storage is unavailable.
    }
  }, [visualStyle]);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        LANDSCAPE_GALLERY_STORAGE_KEY,
        landscapeGalleryEnabled ? 'enabled' : 'disabled',
      );
    } catch {
      // The landscape gallery still works when storage is unavailable.
    }
  }, [landscapeGalleryEnabled]);

  useEffect(() => {
    let timer: number;

    if (coverFlowRequested) {
      setCoverFlowPhase('entering');
      timer = window.setTimeout(() => setCoverFlowPhase('visible'), 420);
    } else {
      setCoverFlowPhase(phase => phase === 'hidden' ? phase : 'exiting');
      timer = window.setTimeout(() => setCoverFlowPhase('hidden'), 360);
    }

    return () => window.clearTimeout(timer);
  }, [coverFlowRequested]);

  useEffect(() => {
    let timer: number;

    if (lyricsVisible) {
      setLyricsPhase(phase => phase === 'visible' || phase === 'entering' ? phase : 'entering');
      timer = window.setTimeout(() => setLyricsPhase('visible'), 520);
    } else {
      setLyricsPhase(phase => phase === 'hidden' || phase === 'exiting' ? phase : 'exiting');
      timer = window.setTimeout(() => setLyricsPhase('hidden'), 480);
    }

    return () => window.clearTimeout(timer);
  }, [lyricsVisible]);

  useEffect(() => {
    const nextTrack = player.currentTrack;

    if (nextTrack?.id === displayedArtworkIdRef.current) {
      setDisplayedArtworkTrack(nextTrack);
      return;
    }

    setArtworkPhase('out');
    const swapTimer = window.setTimeout(() => {
      displayedArtworkIdRef.current = nextTrack?.id;
      setDisplayedArtworkTrack(nextTrack);
      setArtworkPhase('in');
    }, 190);
    const finishTimer = window.setTimeout(() => setArtworkPhase('idle'), 650);

    return () => {
      window.clearTimeout(swapTimer);
      window.clearTimeout(finishTimer);
    };
  }, [player.currentTrack?.id]);

  // ── Clean up cover-flow wheel timers on unmount ────────────────────
  useEffect(() => {
    return () => {
      window.clearTimeout(coverFlowWheelTimerRef.current);
      window.clearTimeout(coverFlowIdleTimerRef.current);
    };
  }, []);

  // ── Context menu ──────────────────────────────────────────────────
  const [contextMenu, setContextMenu] = useState<ContextMenuState | null>(null);

  const handleTrackContextMenu = useCallback((index: number, event: React.MouseEvent) => {
    event.preventDefault();
    event.stopPropagation();
    setContextMenu({ x: event.clientX, y: event.clientY, target: 'track', trackIndex: index });
  }, []);

  const handlePlayerContextMenu = useCallback((event: React.MouseEvent) => {
    event.preventDefault();
    event.stopPropagation();
    setContextMenu({ x: event.clientX, y: event.clientY, target: 'player' });
  }, []);

  const toggleDesktopCoverFlow = useCallback(() => {
    setDesktopCoverFlowEnabled(enabled => !enabled);
  }, []);

  const toggleVisualStyle = useCallback(() => {
    setVisualStyle(style => style === 'apple-music' ? 'classic' : 'apple-music');
  }, []);

  const toggleLandscapeGallery = useCallback(() => {
    if (landscapeGalleryActive) {
      setLandscapeGalleryPreviewEnabled(false);
      if (isMobileLandscape) setLandscapeGalleryEnabled(false);
      return;
    }

    setLandscapeGalleryEnabled(true);
    setLandscapeGalleryPreviewEnabled(true);
  }, [isMobileLandscape, landscapeGalleryActive]);

  const closeLandscapeGallery = useCallback(() => {
    setLandscapeGalleryPreviewEnabled(false);
    if (isMobileLandscape) setLandscapeGalleryEnabled(false);
  }, [isMobileLandscape]);

  const handleCoverFlowWheel = useCallback((event: React.WheelEvent) => {
    if (!coverFlowActive) return;

    event.preventDefault();

    const raw = Math.abs(event.deltaX) > Math.abs(event.deltaY) ? event.deltaX : event.deltaY;
    if (Math.abs(raw) < 8) return;

    // Accumulate direction: fast-scroll ticks sum into one move
    coverFlowWheelDirRef.current += raw > 0 ? 1 : -1;

    // Clear the idle timer — we're actively scrolling, stay in snapping mode
    window.clearTimeout(coverFlowIdleTimerRef.current);

    // Enter snapping mode: disable CSS transitions so items snap instantly,
    // preventing the mid-transition overlap "cylinder" effect.
    if (!coverFlowSnappingRef.current) {
      coverFlowSnappingRef.current = true;
      setCoverFlowSnapping(true);
    }

    // Debounce moves at ~100ms — responsive without flooding React renders
    window.clearTimeout(coverFlowWheelTimerRef.current);
    coverFlowWheelTimerRef.current = window.setTimeout(() => {
      const dir = coverFlowWheelDirRef.current;
      coverFlowWheelDirRef.current = 0;

      if (dir > 0) moveCoverFlowAlbum(1);
      else if (dir < 0) moveCoverFlowAlbum(-1);

      // After the last move, wait for the CSS transition (380ms) to finish,
      // then exit snapping mode so single-step moves get smooth animation again.
      coverFlowIdleTimerRef.current = window.setTimeout(() => {
        coverFlowSnappingRef.current = false;
        setCoverFlowSnapping(false);
      }, 400);
    }, 100);
  }, [coverFlowActive, moveCoverFlowAlbum]);

  const closeContextMenu = useCallback(() => setContextMenu(null), []);

  const contextMenuItems: ContextMenuItem[] = useMemo(() => {
    if (!contextMenu) return [];

    if (contextMenu.target === 'player') {
      const items: ContextMenuItem[] = [];

      // ── Playback controls row (lock screen only) ──────────────
      if (lockScreenActive && hasTrack) {
        items.push({
          custom: (
            <div className="context-menu__playback">
              <button
                type="button"
                className="context-menu__playback-btn"
                aria-label="上一首"
                onClick={(e) => { e.stopPropagation(); player.playPrevious(); closeContextMenu(); }}
              >
                <SkipBack size={20} />
              </button>
              <button
                type="button"
                className="context-menu__playback-btn context-menu__playback-btn--primary"
                aria-label={player.isPlaying ? '暂停' : '播放'}
                onClick={(e) => { e.stopPropagation(); player.togglePlay(); closeContextMenu(); }}
              >
                {player.isPlaying ? <Pause size={24} /> : <Play size={24} />}
              </button>
              <button
                type="button"
                className="context-menu__playback-btn"
                aria-label="下一首"
                onClick={(e) => { e.stopPropagation(); player.playNext(); closeContextMenu(); }}
              >
                <SkipForward size={20} />
              </button>
            </div>
          ),
        });
        items.push({ divider: true });
      }

      if (isDesktopPointer) {
        items.push({
          label: '沉浸模式',
          icon: <GalleryHorizontal size={14} />,
          checked: desktopCoverFlowEnabled,
          onClick: toggleDesktopCoverFlow,
        });
        items.push({ divider: true });
      }

      items.push({
        label: 'Apple Music 现代风格',
        icon: <Palette size={14} />,
        checked: appleMusicStyleEnabled,
        onClick: toggleVisualStyle,
      });

      items.push({
        label: 'iOS 7 横屏专辑画廊',
        icon: <Smartphone size={14} />,
        checked: landscapeGalleryActive,
        onClick: toggleLandscapeGallery,
      });

      items.push({
        label: hasLyrics ? '显示歌词' : '当前歌曲没有歌词',
        icon: <ListMusic size={14} />,
        checked: lyricsVisible,
        disabled: !hasLyrics,
        onClick: () => setLyricsEnabled(enabled => !enabled),
      });

      items.push({
        label: `循环模式：${player.playbackMode === 'sequential' ? '顺序播放' : player.playbackMode === 'list-loop' ? '列表循环' : '单曲循环'}`,
        icon: player.playbackMode === 'single-loop' ? <Repeat1 size={14} /> : <Repeat size={14} />,
        checked: player.playbackMode !== 'sequential',
        onClick: player.cyclePlaybackMode,
      });

      if (isDesktopPointer) {
        items.push({ divider: true });
        items.push({
          label: lockScreenActive ? '退出锁屏' : '锁屏模式',
          icon: <Monitor size={14} />,
          onClick: () => setLockScreenActive(prev => !prev),
        });
      }

      items.push({ divider: true });

      items.push({
        custom: <VolumeSlider volume={player.volume} isMuted={player.isMuted} onVolumeChange={player.setVolume} onToggleMute={player.toggleMute} />,
      });

      return items;
    }

    const { trackIndex } = contextMenu;
    const track = player.tracks[trackIndex];
    if (!track) return [];
    const isCurrent = trackIndex === player.currentIndex;
    const items: ContextMenuItem[] = [];

    if (!isCurrent) {
      items.push({
        label: '播放',
        icon: <Play size={14} />,
        onClick: () => player.playTrackAt(trackIndex),
      });
      items.push({ divider: true });
    }

    items.push({
      label: '从列表中移除',
      icon: <Trash2 size={14} />,
      onClick: () => player.removeTrack(trackIndex),
      danger: true,
    });

    items.push({ divider: true });
    items.push({
      label: 'Apple Music 现代风格',
      icon: <Palette size={14} />,
      checked: appleMusicStyleEnabled,
      onClick: toggleVisualStyle,
    });
    items.push({
      label: 'iOS 7 横屏专辑画廊',
      icon: <Smartphone size={14} />,
      checked: landscapeGalleryActive,
      onClick: toggleLandscapeGallery,
    });

    return items;
  }, [appleMusicStyleEnabled, closeContextMenu, contextMenu, desktopCoverFlowEnabled, hasLyrics, hasTrack, isDesktopPointer, landscapeGalleryActive, lockScreenActive, lyricsVisible, player, toggleDesktopCoverFlow, toggleLandscapeGallery, toggleVisualStyle]);

  useKeyboardShortcuts({
    onTogglePlay: () => {
      player.togglePlay();
    },
    onSeekBackward: () => {
      if (immersiveGalleryActive) moveCoverFlowAlbum(-1);
      else player.seekBy(-5);
    },
    onSeekForward: () => {
      if (immersiveGalleryActive) moveCoverFlowAlbum(1);
      else player.seekBy(5);
    },
    disabled: lockScreenActive,
  });

  const canGoPrevious =
    hasTrack &&
    (player.currentTime > 3 ||
     player.currentIndex > 0 ||
     player.playbackMode !== 'sequential');
  const canGoNext =
    player.currentIndex < player.tracks.length - 1 ||
    (player.playbackMode === 'list-loop' && player.tracks.length > 0);

  return (
    <>
    <main
      className={
        `app-shell${coverFlowActive ? ' app-shell--cover-flow' : ''}` +
        (landscapeGalleryActive ? ' app-shell--ios7-gallery' : '') +
        (coverFlowActive ? ` app-shell--cover-flow-${coverFlowPhase}` : '')
      }
      onContextMenu={(event) => {
        event.preventDefault();
        setContextMenu(null);
      }}
    >
      <audio ref={player.audioRef} preload="metadata" />

      {/* ── Sidebar ──────────────────────────────────────────────── */}
      <aside className={`library-pane${isMobile && !sidebarExpanded ? ' is-collapsed' : ''}`}>
        <div className="brand">
          <img src={logo} alt="LLRadio Logo" width="48" height="48" />
          <div>
            <h1>LLRadio</h1>
            <p>本地音乐播放站</p>
          </div>
          {isMobile && (
            <button
              className={`brand__toggle${sidebarExpanded ? ' brand__toggle--expanded' : ''}`}
              type="button"
              aria-label={sidebarExpanded ? '收起曲库' : '展开曲库'}
              onClick={() => setSidebarExpanded(expanded => !expanded)}
            >
              <ChevronDown size={18} />
            </button>
          )}
        </div>

        {!player.libraryReady ? (
          <div className="queue__empty">
            <Music2 size={28} aria-hidden="true" />
            <span>正在加载曲库…</span>
          </div>
        ) : player.libraryEmpty ? (
          <div className="queue__empty">
            <Music2 size={28} aria-hidden="true" />
            <span>暂无音乐</span>
            <small>将 mp3 / m4a / flac 文件放入<br /><code>/music</code> 目录后重新构建</small>
          </div>
        ) : (
          <TrackList
            tracks={player.tracks}
            currentIndex={player.currentIndex}
            onSelectTrack={player.playTrackAt}
            onContextMenu={handleTrackContextMenu}
          />
        )}
      </aside>

      {/* ── Player pane ──────────────────────────────────────────── */}
      <section
        className={
          `player-pane${coverFlowActive ? ' player-pane--cover-flow' : ''}` +
          (landscapeGalleryActive ? ' player-pane--ios7-gallery' : '') +
          (coverFlowActive ? ` player-pane--cover-flow-${coverFlowPhase}` : '') +
          (lyricsLayoutActive ? ' player-pane--lyrics' : '') +
          (lyricsAnimationActive && lyricsPhase === 'entering' ? ' player-pane--lyrics-entering' : '') +
          (lyricsAnimationActive && lyricsPhase === 'exiting' ? ' player-pane--lyrics-exiting' : '')
        }
        aria-label="当前播放"
        onContextMenu={handlePlayerContextMenu}
        onWheel={coverFlowActive ? handleCoverFlowWheel : undefined}
      >
        {coverFlowActive ? (
          <CoverFlow
            albums={coverFlowAlbums}
            activeAlbumIndex={activeCoverFlowAlbumIndex}
            currentTrackIndex={player.currentIndex}
            onFocusAlbum={focusCoverFlowAlbumAt}
            onSelectTrack={player.playTrackAt}
            snapping={coverFlowSnapping}
          />
        ) : landscapeGalleryActive ? (
          <IOS7AlbumGallery
            albums={coverFlowAlbums}
            activeAlbumIndex={activeCoverFlowAlbumIndex}
            currentTrackIndex={player.currentIndex}
            onFocusAlbum={focusCoverFlowAlbumAt}
            onSelectTrack={player.playTrackAt}
            onClose={closeLandscapeGallery}
          />
        ) : (
          <div className="player-stage">
            <div className="now-playing">
              <div className={`artwork-wrapper artwork-wrapper--${artworkPhase}`}>
                <TrackArtwork
                  seed={displayedArtworkTrack?.id}
                  title={displayedArtworkTrack?.title ?? 'LLRadio'}
                  coverUrl={displayedArtworkTrack?.coverUrl ?? undefined}
                />
              </div>

              <div className="track-info">
                <p>{hasTrack ? '正在播放' : '欢迎使用'}</p>
                <h2 className="track-title">{currentTitle}</h2>
                <span>{currentArtist}</span>
                {player.currentTrack?.album && (
                  <span className="track-album">{player.currentTrack.album}</span>
                )}
                {player.playbackError && (
                  <strong className="track-error">{player.playbackError}</strong>
                )}
              </div>
            </div>

            {lyricsMounted && (
              <div className={`lyrics-panel lyrics-panel--${lyricsPhase}`} aria-label="滚动歌词">
                <Lyrics
                  lrcUrl={player.currentTrack?.lrcUrl}
                  currentTime={player.currentTime}
                  onSeek={player.seekTo}
                  revision={player.lyricsRevision}
                />
              </div>
            )}
          </div>
        )}

        {!immersiveGalleryActive && (
          <div className="transport">
            <ProgressBar
              currentTime={player.currentTime}
              duration={player.duration}
              onSeek={player.seekTo}
            />
            <div className="transport__row">
              <IconButton label="后退 5 秒" onClick={() => player.seekBy(-5)} disabled={!hasTrack}>
                <RotateCcw size={20} aria-hidden="true" />
              </IconButton>
              <PlaybackControls
                isPlaying={player.isPlaying}
                isPlaybackPending={player.isPlaybackPending}
                hasTrack={hasTrack}
                canGoPrevious={canGoPrevious}
                canGoNext={canGoNext}
                onTogglePlay={player.togglePlay}
                onPrevious={player.playPrevious}
                onNext={player.playNext}
              />
              <IconButton label="前进 5 秒" onClick={() => player.seekBy(5)} disabled={!hasTrack}>
                <RotateCw size={20} aria-hidden="true" />
              </IconButton>
            </div>
          </div>
        )}
      </section>

    </main>

    {contextMenu && (
      <ContextMenu
        x={contextMenu.x}
        y={contextMenu.y}
        items={contextMenuItems}
        onClose={closeContextMenu}
      />
    )}

    {lockScreenActive && (
      <LockScreen
        track={player.currentTrack}
        onExit={() => setLockScreenActive(false)}
        onContextMenu={handlePlayerContextMenu}
      />
    )}
    </>
  );
}

export default App;
