import { useState } from 'react';
import { sizesToSell } from '~/domain/sizes';
import { PICTURE_WIDTHS, titleFrom, type DesignInput } from '~/owner/designs';
import { makePictures, pixelsAcross, type NewPicture } from './make-pictures';
import { newUuid } from './new-id';
import { uploadFile } from './upload-file';

async function post<Answer>(body: object): Promise<Answer> {
  const answer = await fetch('/admin/designs/add', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  if (!answer.ok || answer.redirected) throw new Error('You are not signed in any more. Load this page again.');
  return (await answer.json()) as Answer;
}

/** Puts the web copies into the public store and answers with the name of the picture. */
export async function sendPictures({ type, pictures }: NewPicture): Promise<string> {
  const { picture, links, keep } = await post<{ picture: string; links: string[]; keep: string }>({ do: 'start', type });
  const sent = await Promise.all(PICTURE_WIDTHS.map((_, index) => uploadFile(links[index]!, pictures[index]!, () => {}, new AbortController().signal, keep)));
  if (sent.some((result) => result !== 'sent')) throw new Error('The pictures did not get through. Try this file again.');
  return picture;
}

/** What a print file says about the sizes a design can be sold in. */
export const sizesOfFile = ({ facts, madeFor }: Pick<NewPicture, 'facts' | 'madeFor'>): DesignInput['sizes'] => {
  const { sizes, enlarged } = sizesToSell([{ madeFor, pixels: pixelsAcross(facts) }]);
  return sizes.map((size) => ({ size, enlarged: enlarged.includes(size), price: null, cost: null }));
};

export interface NewDesign {
  name: string;
  state: 'waiting' | 'working' | 'done' | 'failed';
  problem?: string;
}

/** Turns many print files into drafts, one after the other. A file that fails does not stop the others. */
export function useNewDesigns(nextNumber: number, onDone: () => void) {
  const [list, setList] = useState<readonly NewDesign[]>([]);
  const busy = list.some(({ state }) => state === 'waiting' || state === 'working');

  async function add(files: readonly File[]) {
    setList(files.map(({ name }) => ({ name, state: 'waiting' })));
    const say = (at: number, part: Partial<NewDesign>) => setList((before) => before.map((one, index) => (index === at ? { ...one, ...part } : one)));
    let number = nextNumber;
    for (const [at, file] of files.entries()) {
      say(at, { state: 'working' });
      try {
        const made = await makePictures(file);
        const picture = await sendPictures(made);
        const { name, bytes, sha256, width, height } = made.facts;
        const design: DesignInput = {
          id: newUuid(), sku: `PP-N-${String(number).padStart(3, '0')}`, title: titleFrom(file.name), titleTamil: '', description: '', searchWords: [], collections: [],
          picture, wide: made.wide, cutChecked: false, sizes: sizesOfFile(made), files: [{ madeFor: made.madeFor, name, bytes, sha256, width, height }],
        };
        const { problem } = await post<{ problem: string | null }>({ do: 'save', design });
        if (problem) throw new Error(problem);
        number += 1;
        say(at, { state: 'done' });
      } catch (error) {
        say(at, { state: 'failed', problem: (error as Error).message });
      }
    }
    onDone();
  }
  return { list, busy, add };
}
