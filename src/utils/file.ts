import type { Track } from '../types/track';

const SUPPORTED_AUDIO_MIME_TYPES = new Set([
  'audio/mpeg',
  'audio/mp3',
  'audio/wav',
  'audio/x-wav',
  'audio/ogg',
  'audio/flac',
  'audio/x-flac',
  'audio/mp4',
  'audio/x-m4a',
  'video/mp4',
]);

const SUPPORTED_AUDIO_EXTENSIONS = new Set(['mp3', 'wav', 'ogg', 'flac', 'm4a', 'mp4']);

export function isSupportedAudioFile(file: File): boolean {
  const extension = getFileExtension(file.name);
  const hasSupportedExtension = SUPPORTED_AUDIO_EXTENSIONS.has(extension);
  const hasSupportedMimeType = file.type ? SUPPORTED_AUDIO_MIME_TYPES.has(file.type) : false;

  return hasSupportedMimeType || hasSupportedExtension;
}

export function createTracksFromFiles(files: File[]): Track[] {
  return files.filter(isSupportedAudioFile).map((file) => {
    const title = stripFileExtension(file.name).trim() || 'Untitled Track';

    return {
      id: createTrackId(file),
      file,
      url: URL.createObjectURL(file),
      title,
      artist: 'Unknown Artist',
      coverSeed: `${file.name}-${file.size}-${file.lastModified}`,
    };
  });
}

function getFileExtension(fileName: string): string {
  const extension = fileName.split('.').pop();
  return extension ? extension.toLowerCase() : '';
}

function stripFileExtension(fileName: string): string {
  return fileName.replace(/\.[^/.]+$/, '');
}

function createTrackId(file: File): string {
  return `${file.name}-${file.size}-${file.lastModified}`;
}
