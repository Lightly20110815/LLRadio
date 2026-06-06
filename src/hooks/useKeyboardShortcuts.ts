import { useEffect } from 'react';

type ShortcutHandlers = {
  onTogglePlay: () => void;
  onSeekBackward: () => void;
  onSeekForward: () => void;
  onToggleMute?: () => void;
  disabled?: boolean;
};

export function useKeyboardShortcuts({
  onTogglePlay,
  onSeekBackward,
  onSeekForward,
  onToggleMute,
  disabled = false,
}: ShortcutHandlers): void {
  useEffect(() => {
    if (disabled) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (isEditableTarget(event.target)) {
        return;
      }

      if (event.code === 'Space') {
        event.preventDefault();
        onTogglePlay();
        return;
      }

      if (event.key === 'ArrowLeft') {
        event.preventDefault();
        onSeekBackward();
        return;
      }

      if (event.key === 'ArrowRight') {
        event.preventDefault();
        onSeekForward();
        return;
      }

      if (event.key.toLowerCase() === 'm' && onToggleMute) {
        event.preventDefault();
        onToggleMute();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [disabled, onSeekBackward, onSeekForward, onToggleMute, onTogglePlay]);
}

function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) {
    return false;
  }

  const tagName = target.tagName.toLowerCase();
  return tagName === 'input' || tagName === 'textarea' || tagName === 'select' || target.isContentEditable;
}
