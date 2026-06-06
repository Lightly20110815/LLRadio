import { useEffect, useRef, type ReactNode } from 'react';

export type ContextMenuItem =
  | { label: string; icon?: ReactNode; onClick: () => void; danger?: boolean }
  | { divider: true };

type ContextMenuProps = {
  x: number;
  y: number;
  items: ContextMenuItem[];
  onClose: () => void;
};

export function ContextMenu({ x, y, items, onClose }: ContextMenuProps) {
  const ref = useRef<HTMLDivElement>(null);

  // Clamp position to viewport after mount
  useEffect(() => {
    const menu = ref.current;
    if (!menu) return;

    const rect = menu.getBoundingClientRect();
    if (x + rect.width > window.innerWidth - 8) {
      menu.style.left = `${window.innerWidth - rect.width - 8}px`;
    }
    if (y + rect.height > window.innerHeight - 8) {
      menu.style.top = `${window.innerHeight - rect.height - 8}px`;
    }
  }, [x, y]);

  // Dismiss on click-outside, Escape, or scroll
  useEffect(() => {
    const handleDown = (event: MouseEvent) => {
      if (ref.current && !ref.current.contains(event.target as Node)) {
        onClose();
      }
    };
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    const handleScroll = () => onClose();

    // Defer mousedown listener to avoid closing from the triggering right-click
    const timer = setTimeout(() => {
      document.addEventListener('mousedown', handleDown);
    }, 0);
    document.addEventListener('keydown', handleKey);
    window.addEventListener('scroll', handleScroll, true);

    return () => {
      clearTimeout(timer);
      document.removeEventListener('mousedown', handleDown);
      document.removeEventListener('keydown', handleKey);
      window.removeEventListener('scroll', handleScroll, true);
    };
  }, [onClose]);

  return (
    <div
      ref={ref}
      className="context-menu"
      style={{ left: x, top: y }}
      role="menu"
    >
      {items.map((item, index) => {
        if ('divider' in item) {
          return <div key={index} className="context-menu__divider" role="separator" />;
        }
        return (
          <button
            key={index}
            className={`context-menu__item${item.danger ? ' context-menu__item--danger' : ''}`}
            type="button"
            role="menuitem"
            onClick={() => {
              item.onClick();
              onClose();
            }}
          >
            {item.icon && <span className="context-menu__icon">{item.icon}</span>}
            <span>{item.label}</span>
          </button>
        );
      })}
    </div>
  );
}
