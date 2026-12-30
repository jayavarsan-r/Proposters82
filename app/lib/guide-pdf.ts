import type { HangingGuide } from '~/domain/hanging-guide';
import type { Over, Space } from '~/domain/space';
import { formatCm, formatSizeCm, type Hmm } from '~/domain/units';

/** A4 in points, the unit of a PDF. */
const PAGE = { width: 595, height: 842, margin: 42 };
/** From this many prints on, the list needs two columns to stay on one page. */
const TWO_COLUMNS_FROM = 9;
const ROW = 29;

const STANDS_ON: Record<Over, { side: string; foot: string }> = {
  desk: { side: 'the left end of the desk', foot: 'the desk top' },
  bed: { side: 'the left side of the bed', foot: 'the top of the headboard' },
  sofa: { side: 'the left end of the sofa', foot: 'the top of the sofa' },
  door: { side: 'the left edge of the door', foot: 'the bottom of the door' },
  wall: { side: 'the left edge of your space', foot: 'the bottom of your space' },
};

/** The built-in PDF fonts only have Western letters. A title they cannot write is left out. */
const canWrite = (text: string) => /^[\x20-\x7e\xa0-\xff]*$/.test(text);
const plain = (text: string) => text.replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/[–—]/g, '-');
const shorten = (text: string, most: number) => (text.length > most ? `${text.slice(0, most - 3).trimEnd()}...` : text);

export interface GuideWords {
  name: string;
  /** Where the top left of the set hangs in its space, or null when the set does not fit. */
  start: { x: Hmm; y: Hmm } | null;
  space: Space;
}

/** One A4 page with the numbered wall and a list. Written by hand: a PDF library is 100 times bigger. */
export function writeGuidePdf(guide: HangingGuide, { name, start, space }: GuideWords): Uint8Array<ArrayBuffer> {
  const { margin } = PAGE;
  const inner = PAGE.width - 2 * margin;
  const out: string[] = [];
  const number = (value: number) => String(Number(value.toFixed(2)));
  // y is counted from the top here, and from the bottom in a PDF
  const text = (words: string, x: number, y: number, size: number, font: 'F1' | 'F2' = 'F1') => {
    const safe = plain(words).replace(/[\\()]/g, '\\$&');
    out.push(`BT /${font} ${number(size)} Tf ${number(x)} ${number(PAGE.height - y)} Td (${safe}) Tj ET`);
  };
  const box = (x: number, y: number, width: number, height: number, paint: 'S' | 'f' | 'B') =>
    out.push(`${number(x)} ${number(PAGE.height - y - height)} ${number(width)} ${number(height)} re ${paint}`);
  const line = (x1: number, y1: number, x2: number, y2: number) =>
    out.push(`${number(x1)} ${number(PAGE.height - y1)} m ${number(x2)} ${number(PAGE.height - y2)} l S`);
  /** Digits and full stops, which are all this centres, have these widths in Helvetica. */
  const digits = (words: string, size: number) =>
    [...words].reduce((sum, letter) => sum + (letter === '.' ? 0.278 : 0.556), 0) * size;

  // Without its own white, a dark PDF reader shows dark letters on black
  out.push('1 g');
  box(0, 0, PAGE.width, PAGE.height, 'f');
  out.push('0.07 g');
  text(`${canWrite(plain(name)) ? name : 'Your wall'}: hanging guide`, margin, 62, 22, 'F2');
  const gapText = guide.sameGap
    ? ` Every gap is ${formatCm(guide.sameGap)} cm.`
    : guide.gaps.length > 0
      ? ' The gaps are in the drawing, in cm.'
      : '';
  text(`The whole wall is ${formatSizeCm(guide.size)}.${gapText}`, margin, 84, 11);

  const columns = guide.steps.length >= TWO_COLUMNS_FROM ? 2 : 1;
  const rows = Math.ceil(guide.steps.length / columns);
  const drawing = { top: 122, height: PAGE.height - margin - rows * ROW - 86 - 122 };
  const scale = Math.min(inner / guide.size.width, drawing.height / guide.size.height);
  const introTop = drawing.top + guide.size.height * scale + 30;
  const listTop = introTop + 56;
  const left = margin + (inner - guide.size.width * scale) / 2;
  const { top } = drawing;

  out.push('0.6 w 0.07 g 0.07 G');
  // The width, as a line with an end at each side
  line(left, top - 12, left + guide.size.width * scale, top - 12);
  line(left, top - 16, left, top - 8);
  line(left + guide.size.width * scale, top - 16, left + guide.size.width * scale, top - 8);
  const width = `${formatCm(guide.size.width)} cm`;
  out.push('1 g');
  box(margin + inner / 2 - 28, top - 18, 56, 12, 'f');
  out.push('0.07 g');
  text(width, margin + inner / 2 - width.length * 2.7, top - 8.5, 10);

  for (const step of guide.steps) {
    const x = left + step.x * scale;
    const y = top + step.y * scale;
    const w = step.width * scale;
    const h = step.height * scale;
    out.push('0.95 g');
    box(x, y, w, h, 'B');
    out.push('0.07 g');
    const size = Math.min(30, h * 0.34);
    text(String(step.number), x + (w - digits(String(step.number), size)) / 2, y + h / 2 + size * 0.2, size, 'F2');
    if (h > 40) text(step.label, x + w / 2 - 6, y + h / 2 + size * 0.2 + 13, 9);
  }
  if (!guide.sameGap) {
    for (const gap of guide.gaps) {
      const label = formatCm(gap.size);
      const w = digits(label, 8);
      const x = left + gap.x * scale - w / 2;
      const y = top + gap.y * scale;
      out.push('1 g');
      box(x - 1, y - 4.5, w + 2, 9, 'f');
      out.push('0.07 g');
      text(label, x, y + 3, 8);
    }
  }
  // The starting point
  out.push('0.7 0.13 0.1 rg');
  box(left - 4, top - 4, 8, 8, 'f');
  out.push('0.07 g');

  text('Mark the starting point, the red square, with removable tape. Measure everything from there.', margin, introTop, 11, 'F2');
  if (start) {
    const { side, foot } = STANDS_ON[space.over];
    text(
      `It is ${formatCm(start.x)} cm from ${side} and ${formatCm(space.height - start.y)} cm above ${foot}.`,
      margin,
      introTop + 16,
      11,
    );
  }
  text('Then find the top left corner of each print:', margin, introTop + 32, 11);

  guide.steps.forEach((step, index) => {
    const x = margin + Math.floor(index / rows) * (inner / 2 + 8);
    const y = listTop + (index % rows) * ROW + 10;
    const paper = `${step.label}, ${formatSizeCm(step)}`;
    const title = canWrite(plain(step.title)) ? `${shorten(plain(step.title), columns === 2 ? 22 : 60)}, ${paper}` : paper;
    text(`${step.number}`, x, y, 11, 'F2');
    text(title, x + 20, y, 10.5, 'F2');
    text(
      step.x === 0 && step.y === 0
        ? 'At the starting point'
        : `${formatCm(step.x)} cm to the right, ${formatCm(step.y)} cm down`,
      x + 20,
      y + 12.5,
      10.5,
    );
  });

  return assemble(out.join('\n'));
}

/** Puts the page into a PDF file. Every character is one byte, so lengths are also positions. */
function assemble(content: string): Uint8Array<ArrayBuffer> {
  const font = (name: string) => `<< /Type /Font /Subtype /Type1 /BaseFont /${name} /Encoding /WinAnsiEncoding >>`;
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PAGE.width} ${PAGE.height}] /Contents 4 0 R /Resources << /Font << /F1 5 0 R /F2 6 0 R >> >> >>`,
    `<< /Length ${content.length} >>\nstream\n${content}\nendstream`,
    font('Helvetica'),
    font('Helvetica-Bold'),
    '<< /Title (Hanging guide) /Producer (Pro Posters) >>',
  ];
  let file = '%PDF-1.4\n';
  const starts = objects.map((object, index) => {
    const at = file.length;
    file += `${index + 1} 0 obj\n${object}\nendobj\n`;
    return at;
  });
  const table = file.length;
  file += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  file += starts.map((at) => `${String(at).padStart(10, '0')} 00000 n \n`).join('');
  file += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R /Info 7 0 R >>\nstartxref\n${table}\n%%EOF\n`;
  return Uint8Array.from(file, (letter) => letter.charCodeAt(0));
}
