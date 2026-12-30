import { useState } from 'react';
import { addPhotos, type Photo } from './photo-box';

/** Puts files in the photo box, and says how far it is and what did not work. */
export function useAddPhotos(onAdded: (photos: Photo[]) => void) {
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [problems, setProblems] = useState<string[]>([]);

  async function add(list: FileList | readonly File[] | null) {
    const files = [...(list ?? [])];
    if (files.length === 0 || progress) return;
    setProblems([]);
    setProgress({ done: 0, total: files.length });
    const result = await addPhotos(files, (done) => setProgress({ done, total: files.length }));
    setProgress(null);
    setProblems(result.problems);
    if (result.added.length > 0) onAdded(result.added);
  }

  return { add, progress, problems };
}
export type AddPhotos = ReturnType<typeof useAddPhotos>;
