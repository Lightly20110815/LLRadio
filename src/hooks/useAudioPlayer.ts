import { useCallback, useEffect, useRef, useState } from 'react';
import type { Track } from '../types/track';

const SEEK_STEP_SECONDS = 5;

export type PlaybackMode = 'sequential' | 'list-loop' | 'single-loop';

function nextPlaybackMode(mode: PlaybackMode): PlaybackMode {
  switch (mode) {
    case 'sequential': return 'list-loop';
    case 'list-loop': return 'single-loop';
    case 'single-loop': return 'sequential';
  }
}

type Manifest = {
  tracks: Track[];
  generated?: string;
};

export type AudioPlayerState = {
  audioRef: React.RefObject<HTMLAudioElement | null>;
  tracks: Track[];
  currentTrack: Track | undefined;
  currentIndex: number;
  isPlaying: boolean;
  isPlaybackPending: boolean;
  playbackError: string | null;
  duration: number;
  currentTime: number;
  libraryReady: boolean;
  libraryEmpty: boolean;
  lyricsRevision: number;
  playbackMode: PlaybackMode;
  volume: number;
  isMuted: boolean;
  togglePlay: () => void;
  playTrackAt: (index: number) => void;
  playPrevious: () => void;
  playNext: () => void;
  seekTo: (time: number) => void;
  seekBy: (delta: number) => void;
  removeTrack: (index: number) => void;
  cyclePlaybackMode: () => void;
  setVolume: (volume: number) => void;
  toggleMute: () => void;
};

function getMediaErrorMessage(error: MediaError | null): string {
  if (!error) return '播放出错';
  switch (error.code) {
    case MediaError.MEDIA_ERR_ABORTED: return '播放被中断';
    case MediaError.MEDIA_ERR_NETWORK: return '网络错误，无法加载音频';
    case MediaError.MEDIA_ERR_DECODE: return '音频解码失败';
    case MediaError.MEDIA_ERR_SRC_NOT_SUPPORTED: return '不支持此音频格式';
    default: return '播放出错';
  }
}

export function useAudioPlayer(): AudioPlayerState {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [tracks, setTracks] = useState<Track[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isPlaybackPending, setIsPlaybackPending] = useState(false);
  const [playbackError, setPlaybackError] = useState<string | null>(null);
  const [duration, setDuration] = useState(0);
  const [currentTime, setCurrentTime] = useState(0);
  const [libraryReady, setLibraryReady] = useState(false);
  const [libraryEmpty, setLibraryEmpty] = useState(false);
  const [lyricsRevision, setLyricsRevision] = useState(0);
  const [volume, setVolumeState] = useState(() => {
    const saved = parseFloat(localStorage.getItem('llradio-volume') ?? '');
    return Number.isFinite(saved) ? Math.max(0, Math.min(1, saved)) : 0.75;
  });
  const [isMuted, setIsMuted] = useState(() => {
    return localStorage.getItem('llradio-muted') === 'true';
  });

  const shouldAutoPlayRef = useRef(false);
  const currentIndexRef = useRef(0);
  const [playbackMode, setPlaybackMode] = useState<PlaybackMode>('sequential');
  const playbackModeRef = useRef<PlaybackMode>('sequential');
  const tracksRef = useRef<Track[]>([]);
  const manifestVersionRef = useRef<string | undefined>(undefined);

  useEffect(() => { currentIndexRef.current = currentIndex; }, [currentIndex]);
  useEffect(() => { playbackModeRef.current = playbackMode; }, [playbackMode]);
  useEffect(() => { tracksRef.current = tracks; }, [tracks]);

  const currentTrack = tracks[currentIndex];

  const loadManifest = useCallback(async (refreshLyrics = false) => {
    const response = await fetch('/music/manifest.json', { cache: 'no-store' });
    if (!response.ok) throw new Error('not found');

    const manifest = await response.json() as Manifest;
    const previousVersion = manifestVersionRef.current;

    if (previousVersion && manifest.generated === previousVersion) return;
    manifestVersionRef.current = manifest.generated;

    const previousTracks = tracksRef.current;
    const currentId = previousTracks[currentIndexRef.current]?.id;
    const durationById = new Map(previousTracks.map(track => [track.id, track.duration]));
    const nextTracks = manifest.tracks.map(track => ({
      ...track,
      duration: durationById.get(track.id) || track.duration,
    }));
    const nextCurrentIndex = currentId
      ? nextTracks.findIndex(track => track.id === currentId)
      : -1;

    setCurrentIndex(nextCurrentIndex >= 0 ? nextCurrentIndex : Math.min(currentIndexRef.current, Math.max(0, nextTracks.length - 1)));
    setTracks(nextTracks);

    setLibraryEmpty(manifest.tracks.length === 0);
    setLibraryReady(true);
    if (refreshLyrics) setLyricsRevision(revision => revision + 1);
  }, []);

  // ── Fetch manifest on mount and watch it during local development ─
  useEffect(() => {
    loadManifest().catch(() => {
      setLibraryReady(true);
      setLibraryEmpty(true);
    });

    if (!import.meta.env.DEV) return;

    const timer = window.setInterval(() => {
      loadManifest(true).catch(() => {});
    }, 700);

    return () => window.clearInterval(timer);
  }, [loadManifest]);

  // ── Load track into <audio> when currentTrack changes ────────────
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio || !currentTrack) return;

    const nextSrc = new URL(currentTrack.url, window.location.href).href;
    if (audio.src !== nextSrc) {
      audio.src = currentTrack.url;
      audio.load();
      setDuration(0);
      setCurrentTime(0);
    }

    if (shouldAutoPlayRef.current) {
      shouldAutoPlayRef.current = false;
      audio.play().catch(() => {});
    }
  }, [currentTrack]);

  // ── Audio element event listeners ─────────────────────────────────
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

    const handleLoadedMetadata = () => {
      const d = Number.isFinite(audio.duration) ? audio.duration : 0;
      setDuration(d);
      setTracks(prev =>
        prev.map((t, i) => (i === currentIndexRef.current ? { ...t, duration: d } : t)),
      );
    };
    const handleTimeUpdate = () => setCurrentTime(audio.currentTime);
    const handlePlay = () => {
      setIsPlaying(true);
      setIsPlaybackPending(false);
      setPlaybackError(null);
    };
    const handlePause = () => {
      setIsPlaying(false);
      setIsPlaybackPending(false);
    };
    const handleError = () => {
      shouldAutoPlayRef.current = false;
      setIsPlaying(false);
      setIsPlaybackPending(false);
      setPlaybackError(getMediaErrorMessage(audio.error));
    };
    const handleEnded = () => {
      const idx = currentIndexRef.current;
      const mode = playbackModeRef.current;

      if (mode === 'single-loop') {
        // Re-play the same track from the beginning
        audio.currentTime = 0;
        setCurrentTime(0);
        audio.play().catch(() => setIsPlaying(false));
        return;
      }

      if (idx < tracksRef.current.length - 1) {
        shouldAutoPlayRef.current = true;
        setCurrentIndex(idx + 1);
      } else if (mode === 'list-loop') {
        // Wrap back to the first track
        shouldAutoPlayRef.current = true;
        setCurrentIndex(0);
      } else {
        // Sequential: stop at the end
        setIsPlaying(false);
        setIsPlaybackPending(false);
        setCurrentTime(0);
        audio.currentTime = 0;
      }
    };

    audio.addEventListener('loadedmetadata', handleLoadedMetadata);
    audio.addEventListener('timeupdate', handleTimeUpdate);
    audio.addEventListener('play', handlePlay);
    audio.addEventListener('pause', handlePause);
    audio.addEventListener('error', handleError);
    audio.addEventListener('ended', handleEnded);

    return () => {
      audio.removeEventListener('loadedmetadata', handleLoadedMetadata);
      audio.removeEventListener('timeupdate', handleTimeUpdate);
      audio.removeEventListener('play', handlePlay);
      audio.removeEventListener('pause', handlePause);
      audio.removeEventListener('error', handleError);
      audio.removeEventListener('ended', handleEnded);
    };
  }, []);

  // ── Volume sync to audio element ─────────────────────────────────
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.volume = volume;
    audio.muted = isMuted;
  }, [volume, isMuted]);

  // ── Media Session API: system-level now-playing widget ───────────
  useEffect(() => {
    if (!('mediaSession' in navigator)) return;

    if (!currentTrack) {
      navigator.mediaSession.metadata = null;
      return;
    }

    const artwork: MediaImage[] = [];
    if (currentTrack.coverUrl) {
      artwork.push({
        src: new URL(currentTrack.coverUrl, window.location.href).href,
        sizes: '512x512',
        type: 'image/jpeg',
      });
    }

    navigator.mediaSession.metadata = new MediaMetadata({
      title: currentTrack.title,
      artist: currentTrack.artist,
      album: currentTrack.album ?? '',
      artwork,
    });
  }, [currentTrack]);

  // Sync playback state
  useEffect(() => {
    if (!('mediaSession' in navigator)) return;
    navigator.mediaSession.playbackState = isPlaying ? 'playing' : 'paused';
  }, [isPlaying]);

  // Media Session action handlers (stable refs to avoid re-registration)
  useEffect(() => {
    if (!('mediaSession' in navigator)) return;

    const handlers: [MediaSessionAction, () => void][] = [
      ['play', () => {
        const audio = audioRef.current;
        if (audio) { audio.play().catch(() => {}); }
      }],
      ['pause', () => {
        const audio = audioRef.current;
        if (audio) audio.pause();
      }],
      ['previoustrack', () => {
        const audio = audioRef.current;
        if (audio && audio.currentTime > 3) {
          audio.currentTime = 0;
        } else if (currentIndexRef.current > 0) {
          shouldAutoPlayRef.current = true;
          setCurrentIndex(i => i - 1);
        } else if (playbackModeRef.current !== 'sequential' && tracksRef.current.length > 0) {
          shouldAutoPlayRef.current = true;
          setCurrentIndex(tracksRef.current.length - 1);
        }
      }],
      ['nexttrack', () => {
        const mode = playbackModeRef.current;
        if (currentIndexRef.current < tracksRef.current.length - 1) {
          shouldAutoPlayRef.current = true;
          setCurrentIndex(i => i + 1);
        } else if (mode === 'list-loop' && tracksRef.current.length > 0) {
          shouldAutoPlayRef.current = true;
          setCurrentIndex(0);
        }
      }],
      ['seekto', (details?: MediaSessionActionDetails) => {
        const audio = audioRef.current;
        if (!audio || details?.seekTime == null) return;
        audio.currentTime = details.seekTime;
      }],
    ];

    for (const [action, handler] of handlers) {
      try { navigator.mediaSession.setActionHandler(action, handler); } catch {}
    }

    return () => {
      for (const [action] of handlers) {
        try { navigator.mediaSession.setActionHandler(action, null); } catch {}
      }
    };
  }, []);

  // ── Controls ──────────────────────────────────────────────────────
  const togglePlay = useCallback(() => {
    const audio = audioRef.current;
    if (!audio || !currentTrack) return;
    if (audio.paused) {
      setIsPlaybackPending(true);
      audio.play().catch(() => setIsPlaybackPending(false));
    } else {
      audio.pause();
    }
  }, [currentTrack]);

  const playTrackAt = useCallback((index: number) => {
    const audio = audioRef.current;

    if (index === currentIndexRef.current) {
      setPlaybackError(null);
      if (audio?.paused) {
        setIsPlaybackPending(true);
        audio.play().catch(() => setIsPlaybackPending(false));
      }
      return;
    }

    shouldAutoPlayRef.current = true;
    setCurrentIndex(index);
    setPlaybackError(null);
  }, []);

  const playPrevious = useCallback(() => {
    const audio = audioRef.current;
    if (audio && audio.currentTime > 3) {
      audio.currentTime = 0;
      return;
    }
    if (currentIndexRef.current > 0) {
      shouldAutoPlayRef.current = true;
      setCurrentIndex(i => i - 1);
    } else if (playbackModeRef.current !== 'sequential' && tracksRef.current.length > 0) {
      shouldAutoPlayRef.current = true;
      setCurrentIndex(tracksRef.current.length - 1);
    }
  }, []);

  const playNext = useCallback(() => {
    const mode = playbackModeRef.current;
    if (currentIndexRef.current < tracksRef.current.length - 1) {
      shouldAutoPlayRef.current = true;
      setCurrentIndex(i => i + 1);
    } else if (mode === 'list-loop' && tracksRef.current.length > 0) {
      shouldAutoPlayRef.current = true;
      setCurrentIndex(0);
    }
  }, []);

  const seekTo = useCallback((time: number) => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.currentTime = time;
    setCurrentTime(time);
  }, []);

  const seekByFn = useCallback((delta: number) => {
    const audio = audioRef.current;
    if (!audio) return;
    const next = Math.max(0, Math.min(audio.duration || 0, audio.currentTime + delta));
    audio.currentTime = next;
    setCurrentTime(next);
  }, []);

  const cyclePlaybackMode = useCallback(() => {
    setPlaybackMode(mode => nextPlaybackMode(mode));
  }, []);

  const setVolume = useCallback((v: number) => {
    const clamped = Math.max(0, Math.min(1, v));
    setVolumeState(clamped);
    setIsMuted(false);
    localStorage.setItem('llradio-volume', String(clamped));
    localStorage.setItem('llradio-muted', 'false');
  }, []);

  const toggleMute = useCallback(() => {
    setIsMuted(muted => {
      const next = !muted;
      localStorage.setItem('llradio-muted', String(next));
      return next;
    });
  }, []);

  const removeTrack = useCallback((index: number) => {
    const audio = audioRef.current;
    setTracks(prev => {
      if (prev.length <= 1) {
        if (audio) { audio.pause(); audio.removeAttribute('src'); audio.load(); }
        setIsPlaying(false);
        setCurrentIndex(0);
        return [];
      }
      const next = prev.filter((_, i) => i !== index);
      const idx = currentIndexRef.current;
      if (index === idx) {
        if (audio) audio.pause();
        setIsPlaying(false);
        setCurrentIndex(Math.min(index, next.length - 1));
      } else if (index < idx) {
        setCurrentIndex(idx - 1);
      }
      return next;
    });
  }, []);

  return {
    audioRef,
    tracks,
    currentTrack,
    currentIndex,
    isPlaying,
    isPlaybackPending,
    playbackError,
    duration,
    currentTime,
    libraryReady,
    libraryEmpty,
    lyricsRevision,
    playbackMode,
    togglePlay,
    playTrackAt,
    playPrevious,
    playNext,
    seekTo,
    seekBy: (delta: number) => seekByFn(delta || SEEK_STEP_SECONDS),
    removeTrack,
    cyclePlaybackMode,
    volume,
    isMuted,
    setVolume,
    toggleMute,
  };
}
