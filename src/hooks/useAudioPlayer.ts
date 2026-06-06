import { useCallback, useEffect, useRef, useState } from 'react';
import type { Track } from '../types/track';

const SEEK_STEP_SECONDS = 5;

type Manifest = {
  tracks: Omit<Track, 'duration'>[];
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
  togglePlay: () => void;
  playTrackAt: (index: number) => void;
  playPrevious: () => void;
  playNext: () => void;
  seekTo: (time: number) => void;
  seekBy: (delta: number) => void;
  removeTrack: (index: number) => void;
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

  const shouldAutoPlayRef = useRef(false);
  const currentIndexRef = useRef(0);
  const tracksRef = useRef<Track[]>([]);

  useEffect(() => { currentIndexRef.current = currentIndex; }, [currentIndex]);
  useEffect(() => { tracksRef.current = tracks; }, [tracks]);

  const currentTrack = tracks[currentIndex];

  // ── Fetch manifest on mount ───────────────────────────────────────
  useEffect(() => {
    fetch('/music/manifest.json')
      .then(res => {
        if (!res.ok) throw new Error('not found');
        return res.json() as Promise<Manifest>;
      })
      .then(manifest => {
        setTracks(manifest.tracks);
        setLibraryEmpty(manifest.tracks.length === 0);
        setLibraryReady(true);
      })
      .catch(() => {
        setLibraryReady(true);
        setLibraryEmpty(true);
      });
  }, []);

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
      if (idx < tracksRef.current.length - 1) {
        shouldAutoPlayRef.current = true;
        setCurrentIndex(idx + 1);
      } else {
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
    }
  }, []);

  const playNext = useCallback(() => {
    if (currentIndexRef.current < tracksRef.current.length - 1) {
      shouldAutoPlayRef.current = true;
      setCurrentIndex(i => i + 1);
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
    togglePlay,
    playTrackAt,
    playPrevious,
    playNext,
    seekTo,
    seekBy: (delta: number) => seekByFn(delta || SEEK_STEP_SECONDS),
    removeTrack,
  };
}
