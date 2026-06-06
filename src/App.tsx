import { Music2, Play, RotateCcw, RotateCw, Trash2 } from 'lucide-react';
import { useCallback, useMemo, useState } from 'react';
import { ContextMenu, type ContextMenuItem } from './components/ContextMenu';
import { IconButton } from './components/IconButton';
import { Lyrics } from './components/Lyrics';
import { PlaybackControls } from './components/PlaybackControls';
import { ProgressBar } from './components/ProgressBar';
import { TrackArtwork } from './components/TrackArtwork';
import { TrackList } from './components/TrackList';
import { useAudioPlayer } from './hooks/useAudioPlayer';
import { useKeyboardShortcuts } from './hooks/useKeyboardShortcuts';
import logo from './assets/logo.svg';

type ContextMenuState = { x: number; y: number; trackIndex: number };

function App() {
  const player = useAudioPlayer();
  const currentTitle = player.currentTrack?.title ?? 'LLRadio';
  const currentArtist = player.currentTrack?.artist ?? '本地音乐播放站';
  const hasTrack = Boolean(player.currentTrack);

  // ── Context menu ──────────────────────────────────────────────────
  const [contextMenu, setContextMenu] = useState<ContextMenuState | null>(null);

  const handleTrackContextMenu = useCallback((index: number, event: React.MouseEvent) => {
    event.preventDefault();
    setContextMenu({ x: event.clientX, y: event.clientY, trackIndex: index });
  }, []);

  const closeContextMenu = useCallback(() => setContextMenu(null), []);

  const contextMenuItems: ContextMenuItem[] = useMemo(() => {
    if (!contextMenu) return [];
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

    return items;
  }, [contextMenu, player]);

  useKeyboardShortcuts({
    onTogglePlay: player.togglePlay,
    onSeekBackward: () => player.seekBy(-5),
    onSeekForward: () => player.seekBy(5),
  });

  const canGoPrevious = player.currentIndex > 0 || player.currentTime > 3;
  const canGoNext = player.currentIndex < player.tracks.length - 1;

  return (
    <main className="app-shell" onContextMenu={(e) => { if (!contextMenu) e.preventDefault(); }}>
      <audio ref={player.audioRef} preload="metadata" />

      {/* ── Sidebar ──────────────────────────────────────────────── */}
      <aside className="library-pane">
        <div className="brand">
          <img src={logo} alt="LLRadio Logo" width="48" height="48" />
          <div>
            <h1>LLRadio</h1>
            <p>本地音乐播放站</p>
          </div>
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
      <section className="player-pane" aria-label="当前播放">
        <div className="now-playing">
          <div className="artwork-wrapper">
            <TrackArtwork
              seed={player.currentTrack?.id}
              title={currentTitle}
              coverUrl={player.currentTrack?.coverUrl ?? undefined}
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

        <Lyrics
          lrcUrl={player.currentTrack?.lrcUrl}
          currentTime={player.currentTime}
          onSeek={player.seekTo}
        />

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
      </section>

      {contextMenu && (
        <ContextMenu
          x={contextMenu.x}
          y={contextMenu.y}
          items={contextMenuItems}
          onClose={closeContextMenu}
        />
      )}
    </main>
  );
}

export default App;
