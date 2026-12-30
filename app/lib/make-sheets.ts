import type { Sheet } from '~/domain/sheets';
import { artKey, fileOf, photosOf, type PrintPiece } from '~/owner/pieces';
import { drawPiece, loadLetters } from './draw-piece';
import { openImage } from './draw-photo';
import { writeSheetPdf, type DrawnPiece } from './sheet-pdf';

/** Draws one sheet and gives back its PDF. One at a time: a sheet with an A3 needs much memory. */
export async function makeSheetPdf(sheet: Sheet<PrintPiece>, title: string, files: ReadonlyMap<string, File>, links: Record<string, string>): Promise<Blob> {
  await loadLetters();
  const pieces = new Map(sheet.places.flatMap(({ piece }) => (piece ? [[artKey(piece), piece] as const] : [])));
  const images = new Map<string, HTMLImageElement>();
  const urls: string[] = [];
  const open = async (id: string, content: Blob) => {
    const url = URL.createObjectURL(content);
    urls.push(url);
    images.set(id, await openImage(url));
  };
  try {
    for (const piece of pieces.values()) {
      if (piece.art.from === 'file') {
        const file = fileOf(piece);
        const here = file && files.get(file.sha256);
        if (!here) throw new Error(`The print file of ${piece.art.title} is not in your folder.`);
        if (!images.has(file.sha256)) await open(file.sha256, here);
      }
      for (const { file } of photosOf(piece)) {
        if (!file) throw new Error('A photo is missing.');
        if (images.has(file.id)) continue;
        const answer = await fetch(links[file.id] ?? '').catch(() => null);
        if (!answer?.ok) throw new Error('The links to the photos have run out. Load this page again, then try once more.');
        await open(file.id, await answer.blob());
      }
    }
    const drawn = new Map<string, DrawnPiece>();
    for (const [key, piece] of pieces) drawn.set(key, await drawPiece(piece, (id) => images.get(id)!, sheet.template === 'a3Short'));
    return writeSheetPdf(sheet.places, (piece) => drawn.get(artKey(piece))!, title);
  } finally {
    urls.forEach((url) => URL.revokeObjectURL(url));
  }
}
