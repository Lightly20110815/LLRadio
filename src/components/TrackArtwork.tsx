import type { CSSProperties } from 'react';

type TrackArtworkProps = {
  seed?: string;
  title?: string;
  coverUrl?: string;
};

const PALETTES = [
  ['#365486', '#7FC7D9', '#DCF2F1'],
  ['#8E7AB5', '#B784B7', '#E493B3'],
  ['#1F6E8C', '#84A7A1', '#E4F1FF'],
  ['#395144', '#AA8B56', '#F0EBCE'],
  ['#6D2932', '#C7B7A3', '#FDF0D1'],
];

export function TrackArtwork({ seed = '', title = 'LLRadio', coverUrl }: TrackArtworkProps) {
  if (coverUrl) {
    return (
      <div className="artwork" aria-label={`${title} artwork`}>
        <img
          className="artwork__image"
          src={coverUrl}
          alt={`${title} cover`}
          decoding="async"
          draggable={false}
          onDragStart={(event) => event.preventDefault()}
        />
      </div>
    );
  }

  const palette = PALETTES[getHash(seed) % PALETTES.length];
  const initials = title
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0]?.toUpperCase())
    .join('');

  return (
    <div
      className="artwork"
      aria-label={`${title} artwork`}
      style={
        {
          '--artwork-a': palette[0],
          '--artwork-b': palette[1],
          '--artwork-c': palette[2],
        } as CSSProperties
      }
    >
      <span>{initials || 'LL'}</span>
    </div>
  );
}

function getHash(input: string): number {
  let hash = 0;

  for (let index = 0; index < input.length; index += 1) {
    hash = (hash << 5) - hash + input.charCodeAt(index);
    hash |= 0;
  }

  return Math.abs(hash);
}
