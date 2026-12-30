import { cutMarks, isTurned, type SheetPlace } from '~/domain/sheets';
import { FINISHED } from '~/domain/sizes';
import type { Hmm } from '~/domain/units';

/** A4 and the A3+ sheet are given in millimetres, a PDF counts in points: 72 to an inch. */
const points = (value: Hmm) => Number(((value / 2540) * 72).toFixed(3));

export interface DrawnPiece {
  jpeg: Uint8Array;
  /** In pixels. */
  width: number;
  height: number;
}

/**
 * One sheet as a PDF of exactly 330.2 × 482.6 mm. `art` gives the picture of each filled place, upright.
 * Pieces with the same picture share it. Written by hand, like the hanging guide.
 */
export function writeSheetPdf<Piece extends { wide: boolean }>(places: readonly SheetPlace<Piece>[], art: (piece: Piece) => DrawnPiece, title: string): Blob {
  const page = { width: points(FINISHED.sheet.width), height: points(FINISHED.sheet.height) };
  const pictures = [...new Set(places.flatMap(({ piece }) => (piece ? [art(piece)] : [])))];
  const lines: string[] = [];
  for (const place of places) {
    if (!place.piece) continue;
    const [x, width, height] = [points(place.x), points(place.width), points(place.height)];
    // y is counted from the top here, and from the bottom in a PDF
    const y = page.height - points(place.y) - height;
    const at = isTurned(place, place.piece.wide) ? [0, height, -width, 0, x + width, y] : [width, 0, 0, height, x, y];
    lines.push(`q ${at.map((value) => Number(value.toFixed(3))).join(' ')} cm /P${pictures.indexOf(art(place.piece))} Do Q`);
  }
  lines.push('0.25 w 0 G');
  for (const { x1, y1, x2, y2 } of cutMarks(places)) {
    lines.push(`${points(x1)} ${Number((page.height - points(y1)).toFixed(3))} m ${points(x2)} ${Number((page.height - points(y2)).toFixed(3))} l S`);
  }
  const content = lines.join('\n');

  const first = 5;
  const objects: (string | [string, Uint8Array])[] = [
    // Without this, print windows shrink the page to fit, and nothing has its size any more
    '<< /Type /Catalog /Pages 2 0 R /ViewerPreferences << /PrintScaling /None >> >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${page.width} ${page.height}] /Contents 4 0 R /Resources << /XObject << ${pictures.map((_, index) => `/P${index} ${first + index} 0 R`).join(' ')} >> >> >>`,
    `<< /Length ${content.length} >>\nstream\n${content}\nendstream`,
    ...pictures.map(({ jpeg, width, height }): [string, Uint8Array] => [
      `<< /Type /XObject /Subtype /Image /Width ${width} /Height ${height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpeg.length} >>\nstream\n`, jpeg,
    ]),
    `<< /Title (${title.replace(/[^\x20-\x7e]/g, '-').replace(/[\\()]/g, '\\$&')}) /Producer (Pro Posters) >>`,
  ];

  const parts: (string | Uint8Array<ArrayBuffer>)[] = [];
  let length = 0;
  const write = (part: string | Uint8Array) => {
    // Every character is one byte, so lengths are also positions
    parts.push(typeof part === 'string' ? part : (part as Uint8Array<ArrayBuffer>));
    length += part.length;
  };
  write('%PDF-1.4\n');
  const starts = objects.map((object, index) => {
    const at = length;
    write(`${index + 1} 0 obj\n`);
    if (typeof object === 'string') write(object);
    else {
      write(object[0]);
      write(object[1]);
      write('\nendstream');
    }
    write('\nendobj\n');
    return at;
  });
  const table = length;
  write(`xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${starts.map((at) => `${String(at).padStart(10, '0')} 00000 n \n`).join('')}`);
  write(`trailer\n<< /Size ${objects.length + 1} /Root 1 0 R /Info ${objects.length} 0 R >>\nstartxref\n${table}\n%%EOF\n`);
  return new Blob(parts, { type: 'application/pdf' });
}
