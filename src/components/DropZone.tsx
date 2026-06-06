import { ChangeEvent, DragEvent, useRef, useState } from 'react';
import { Upload } from 'lucide-react';
import { createTracksFromFiles } from '../utils/file';
import type { Track } from '../types/track';

type DropZoneProps = {
  onTracksSelected: (tracks: Track[]) => void;
};

export function DropZone({ onTracksSelected }: DropZoneProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const handleFiles = (fileList: FileList | null) => {
    if (!fileList) {
      return;
    }

    const tracks = createTracksFromFiles(Array.from(fileList));
    if (tracks.length > 0) {
      onTracksSelected(tracks);
    }
  };

  const handleInputChange = (event: ChangeEvent<HTMLInputElement>) => {
    handleFiles(event.target.files);
    event.target.value = '';
  };

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setIsDragging(false);
    handleFiles(event.dataTransfer.files);
  };

  return (
    <section
      className={`drop-zone${isDragging ? ' is-dragging' : ''}`}
      onDragOver={(event) => {
        event.preventDefault();
        setIsDragging(true);
      }}
      onDragLeave={() => setIsDragging(false)}
      onDrop={handleDrop}
    >
      <button className="drop-zone__button" type="button" onClick={() => inputRef.current?.click()}>
        <Upload aria-hidden="true" size={18} />
        <span>添加本地音乐</span>
      </button>
      <p>新文件会追加到队列。支持 MP3、WAV、OGG、FLAC、M4A、MP4。</p>
      <input
        ref={inputRef}
        type="file"
        accept="audio/mpeg,audio/mp3,audio/wav,audio/ogg,audio/flac,audio/mp4,video/mp4,.mp3,.wav,.ogg,.flac,.m4a,.mp4"
        multiple
        onChange={handleInputChange}
      />
    </section>
  );
}
