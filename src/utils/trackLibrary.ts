import type { Track } from '../types/track';

const DATABASE_NAME = 'llradio-library';
const DATABASE_VERSION = 1;
const TRACK_STORE = 'tracks';
const COVER_STORE = 'covers';

type PersistedTrack = {
  id: string;
  file: File;
  title: string;
  artist: string;
  duration?: number;
  coverSeed?: string;
  order: number;
  updatedAt: number;
};

type PersistedCover = {
  trackId: string;
  file: File;
  updatedAt: number;
};

export async function loadStoredTracks(): Promise<Track[]> {
  const database = await openLibraryDatabase();

  try {
    const [persistedTracks, persistedCovers] = await Promise.all([
      getAllFromStore<PersistedTrack>(database, TRACK_STORE),
      getAllFromStore<PersistedCover>(database, COVER_STORE),
    ]);
    const coversByTrackId = new Map(persistedCovers.map((cover) => [cover.trackId, cover.file]));

    return persistedTracks
      .sort((left, right) => left.order - right.order)
      .map((track) => createTrackFromPersistedTrack(track, coversByTrackId.get(track.id)));
  } finally {
    database.close();
  }
}

export async function saveStoredTracks(tracks: Track[]): Promise<void> {
  const database = await openLibraryDatabase();
  const transaction = database.transaction([TRACK_STORE, COVER_STORE], 'readwrite');
  const trackStore = transaction.objectStore(TRACK_STORE);
  const coverStore = transaction.objectStore(COVER_STORE);

  try {
    await Promise.all([requestToPromise(trackStore.clear()), requestToPromise(coverStore.clear())]);

    const updatedAt = Date.now();
    await Promise.all(
      tracks.flatMap((track, order) => {
        const writes: Promise<unknown>[] = [
          requestToPromise(
            trackStore.put({
              id: track.id,
              file: track.file,
              title: track.title,
              artist: track.artist,
              duration: track.duration,
              coverSeed: track.coverSeed,
              order,
              updatedAt,
            } satisfies PersistedTrack),
          ),
        ];

        if (track.coverFile) {
          writes.push(
            requestToPromise(
              coverStore.put({
                trackId: track.id,
                file: track.coverFile,
                updatedAt,
              } satisfies PersistedCover),
            ),
          );
        }

        return writes;
      }),
    );

    await transactionToPromise(transaction);
  } finally {
    database.close();
  }
}

export async function clearStoredTracks(): Promise<void> {
  const database = await openLibraryDatabase();
  const transaction = database.transaction([TRACK_STORE, COVER_STORE], 'readwrite');

  try {
    transaction.objectStore(TRACK_STORE).clear();
    transaction.objectStore(COVER_STORE).clear();
    await transactionToPromise(transaction);
  } finally {
    database.close();
  }
}

function createTrackFromPersistedTrack(track: PersistedTrack, coverFile: File | undefined): Track {
  return {
    id: track.id,
    file: track.file,
    url: URL.createObjectURL(track.file),
    title: track.title,
    artist: track.artist,
    duration: track.duration,
    coverSeed: track.coverSeed,
    coverFile,
    coverUrl: coverFile ? URL.createObjectURL(coverFile) : undefined,
  };
}

function openLibraryDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DATABASE_NAME, DATABASE_VERSION);

    request.onupgradeneeded = () => {
      const database = request.result;

      if (!database.objectStoreNames.contains(TRACK_STORE)) {
        database.createObjectStore(TRACK_STORE, { keyPath: 'id' });
      }

      if (!database.objectStoreNames.contains(COVER_STORE)) {
        database.createObjectStore(COVER_STORE, { keyPath: 'trackId' });
      }
    };

    request.onerror = () => reject(request.error ?? new Error('Unable to open local music library.'));
    request.onsuccess = () => resolve(request.result);
  });
}

function getAllFromStore<T>(database: IDBDatabase, storeName: string): Promise<T[]> {
  const transaction = database.transaction(storeName, 'readonly');
  const store = transaction.objectStore(storeName);

  return requestToPromise<T[]>(store.getAll());
}

function requestToPromise<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onerror = () => reject(request.error ?? new Error('IndexedDB request failed.'));
    request.onsuccess = () => resolve(request.result);
  });
}

function transactionToPromise(transaction: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    transaction.onerror = () => reject(transaction.error ?? new Error('IndexedDB transaction failed.'));
    transaction.onabort = () => reject(transaction.error ?? new Error('IndexedDB transaction aborted.'));
    transaction.oncomplete = () => resolve();
  });
}
