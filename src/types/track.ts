export type Track = {
  id: string;
  url: string;
  title: string;
  artist: string;
  album?: string;
  duration?: number;
  coverUrl?: string | null;
  lrcUrl?: string | null;
};
