import { useEffect } from 'react';
import { create } from 'zustand';
import type { Product } from '~/domain/catalogue';
import type { Crop, PhotoSize } from '~/domain/crop';
import { checkPhotoFile, describePhotoProblem, HEAD_BYTES, MOST_PHOTOS } from '~/domain/photo-file';
import { copyPhoto, cutPhoto, openImage } from './draw-photo';
import { newId } from './new-id';
import { ownPhotoSlug, ownProduct, paperOf, type Cut } from './own-photos';

export interface Photo extends PhotoSize {
  id: string;
  /** Addresses for `<img>`. They work only in this tab. */
  image: string;
  small: string;
}

interface SavedPhoto extends PhotoSize {
  id: string;
  added: number;
  full: Blob;
  little: Blob;
}
type SavedCut = Omit<Cut, 'image'> & { print: Blob };

interface PhotoBox {
  /** `forgetful`: this browser refuses to keep photos, so they are gone when the page closes. */
  status: 'opening' | 'ready' | 'forgetful';
  photos: Photo[];
  cuts: Cut[];
}

/**
 * The customer's photos. They stay on this phone, in the browser's own database, until an order is
 * saved. Local storage never holds one.
 */
const useBox = create<PhotoBox>(() => ({ status: 'opening', photos: [], cuts: [] }));

const SMALL_SIDE = 640;
/** As wide as the shop's own pictures. */
const CUT_PIXELS = 750;

let database: Promise<IDBDatabase> | null = null;

const answer = <Value>(request: IDBRequest<Value>): Promise<Value> =>
  new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('The photo box did not open'));
  });

function openDatabase(): Promise<IDBDatabase> {
  database ??= new Promise((resolve, reject) => {
    const request = indexedDB.open('pp-photos', 1);
    request.onupgradeneeded = () => {
      request.result.createObjectStore('photos', { keyPath: 'id' });
      request.result.createObjectStore('cuts', { keyPath: 'id' });
    };
    request.onblocked = () => reject(new Error('The photo box is busy'));
    answer(request).then(resolve, reject);
  });
  return database;
}

const store = async (name: 'photos' | 'cuts', mode: IDBTransactionMode = 'readonly') =>
  (await openDatabase()).transaction(name, mode).objectStore(name);

/** Keeps something, or notes that this browser does not. The page goes on either way. */
async function keep(name: 'photos' | 'cuts', value: SavedPhoto | SavedCut) {
  try {
    await answer((await store(name, 'readwrite')).put(value));
  } catch {
    useBox.setState({ status: 'forgetful' });
  }
}

const forget = async (name: 'photos' | 'cuts', id: string) => {
  try {
    await answer((await store(name, 'readwrite')).delete(id));
  } catch {
    // It was never kept, so there is nothing to forget
  }
};

const showPhoto = ({ id, width, height, full, little }: SavedPhoto): Photo => ({
  id, width, height, image: URL.createObjectURL(full), small: URL.createObjectURL(little),
});
const showCut = ({ print, ...cut }: SavedCut): Cut => ({ ...cut, image: URL.createObjectURL(print) });

let opened: Promise<void> | null = null;

export function openPhotoBox(): Promise<void> {
  opened ??= (async () => {
    try {
      const photos = (await answer((await store('photos')).getAll())) as SavedPhoto[];
      const cuts = (await answer((await store('cuts')).getAll())) as SavedCut[];
      useBox.setState({
        status: 'ready',
        photos: photos.sort((a, b) => a.added - b.added).map(showPhoto),
        cuts: cuts.map(showCut),
      });
    } catch {
      useBox.setState({ status: 'forgetful' });
    }
  })();
  return opened;
}

/** The photo box, opened when the first page asks for it. */
export function usePhotoBox(): PhotoBox {
  useEffect(() => void openPhotoBox(), []);
  return useBox();
}

export interface AddedPhotos {
  added: Photo[];
  /** One sentence for each file that did not work. */
  problems: string[];
}

/** One after the other: a phone has no room for ten open photos. */
export async function addPhotos(files: readonly File[], onProgress: (done: number) => void = () => {}): Promise<AddedPhotos> {
  await openPhotoBox();
  const added: Photo[] = [];
  const problems: string[] = [];
  for (const [index, file] of files.entries()) {
    onProgress(index);
    const say = (problem: Parameters<typeof describePhotoProblem>[0]) => problems.push(describePhotoProblem(problem, file.name));
    if (useBox.getState().photos.length >= MOST_PHOTOS) {
      say('tooMany');
      continue;
    }
    const problem = checkPhotoFile(new Uint8Array(await file.slice(0, HEAD_BYTES).arrayBuffer()), file.size);
    if (problem) {
      say(problem);
      continue;
    }
    const url = URL.createObjectURL(file);
    try {
      const image = await openImage(url);
      const full = await copyPhoto(image);
      const little = await copyPhoto(image, SMALL_SIDE, 0.8);
      const saved: SavedPhoto = {
        id: newId(), added: Date.now() + index, width: full.width, height: full.height, full: full.blob, little: little.blob,
      };
      await keep('photos', saved);
      const photo = showPhoto(saved);
      added.push(photo);
      useBox.setState(({ photos }) => ({ photos: [...photos, photo] }));
    } catch {
      say('broken');
    } finally {
      URL.revokeObjectURL(url);
    }
  }
  return { added, problems };
}

/** Takes a photo off this phone, with every poster that was cut from it. */
export async function removePhoto(id: string) {
  const { photos, cuts } = useBox.getState();
  const gone = cuts.filter(({ photo }) => photo === id);
  useBox.setState({ photos: photos.filter((photo) => photo.id !== id), cuts: cuts.filter(({ photo }) => photo !== id) });
  await Promise.all([forget('photos', id), ...gone.map((cut) => forget('cuts', cut.id))]);
  for (const photo of photos) {
    if (photo.id !== id) continue;
    URL.revokeObjectURL(photo.image);
    URL.revokeObjectURL(photo.small);
  }
  for (const { image } of gone) URL.revokeObjectURL(image);
}

/** Cuts a poster out of a photo. Returns its address as a design. A cut never changes, so Undo can go back to it. */
export async function makeCut(photo: Photo, crop: Crop, wide: boolean): Promise<string> {
  const same = useBox.getState().cuts.find(
    (cut) => cut.photo === photo.id && cut.wide === wide && JSON.stringify(cut.crop) === JSON.stringify(crop),
  );
  if (same) return ownPhotoSlug(same.id, wide);
  const print = await cutPhoto(await openImage(photo.image), photo, paperOf('a4', wide), crop, CUT_PIXELS);
  const saved: SavedCut = { id: newId(), photo: photo.id, crop, wide, print };
  await keep('cuts', saved);
  useBox.setState(({ cuts }) => ({ cuts: [...cuts, showCut(saved)] }));
  return ownPhotoSlug(saved.id, wide);
}

/** The posters of own photos, as designs. Newest first. */
export const ownProducts = ({ photos, cuts }: PhotoBox): Product[] =>
  cuts.toReversed().map((cut) => ownProduct(ownPhotoSlug(cut.id, cut.wide), cut, photos.find(({ id }) => id === cut.photo)));
