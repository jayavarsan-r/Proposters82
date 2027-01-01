import { CALENDAR_CARD, MONTHS, monthGrid, WEEKDAYS } from '~/domain/calendar';
import { FILL, placePhoto, type Crop } from '~/domain/crop';
import { captionHeight } from '~/domain/photo-prints';
import { PIECE_SIZE, SHORT_A3 } from '~/domain/sheets';
import { CARD_BORDER, FINISHED, PRINT_DPI, PRINT_PIXELS, stripFrames } from '~/domain/sizes';
import type { Hmm, Size } from '~/domain/units';
import type { PrintPiece } from '~/owner/pieces';
import type { DrawnPiece } from './sheet-pdf';

/** What a phone's browser can draw at once. An A3 is a little more, so there it gets 294 dots an inch. */
const PHONE_AREA = 16_700_000;
const QUALITY = 0.95;
const PIXELS = { a3: PRINT_PIXELS.a3, a4: PRINT_PIXELS.a4, a6: PRINT_PIXELS.a6, card: PRINT_PIXELS.card, strip: PRINT_PIXELS.stripWide, slim: PRINT_PIXELS.stripSlim, calendar: PRINT_PIXELS.calendarCard };

type Images = (id: string) => HTMLImageElement;

/** A piece as it is printed, at 300 dots an inch. The measures are those of photo-print.tsx. */
export async function drawPiece({ kind, wide, art }: PrintPiece, image: Images, short: boolean): Promise<DrawnPiece> {
  const upright = kind === 'a3' && short ? SHORT_A3 : PIECE_SIZE[kind];
  const paper = wide ? { width: upright.height, height: upright.width } : upright;
  const [across, down] = kind === 'a3' && short ? [Math.round((SHORT_A3.width / 2540) * PRINT_DPI), PRINT_PIXELS.a3[1]] : PIXELS[kind];
  const less = navigator.maxTouchPoints > 1 ? Math.min(1, Math.sqrt(PHONE_AREA / (across * down))) : 1;
  const canvas = document.createElement('canvas');
  [canvas.width, canvas.height] = (wide ? [down, across] : [across, down]).map((pixels) => Math.floor(pixels * less)) as [number, number];
  const pen = canvas.getContext('2d')!;
  pen.imageSmoothingQuality = 'high';
  pen.fillStyle = '#fff';
  pen.fillRect(0, 0, canvas.width, canvas.height);
  // From here on everything is measured in Hmm
  pen.scale(canvas.width / paper.width, canvas.height / paper.height);

  const photo = (source: HTMLImageElement, size: { width: number; height: number }, crop: Crop, frame: Size, x: Hmm = 0, y: Hmm = 0) => {
    const { source: from, target } = placePhoto(size, frame, crop);
    // The stored size and the file agree. This only guards against a browser that made it smaller
    const real = source.naturalWidth / size.width;
    pen.drawImage(source, from.x * real, from.y * real, from.width * real, from.height * real, x + target.x, y + target.y, target.width, target.height);
  };
  const text = (words: string, x: Hmm, y: Hmm, size: Hmm, { weight = 500, colour = '#111', align = 'center' as CanvasTextAlign } = {}) => {
    pen.font = `${weight} ${size}px 'Instrument Sans Variable', 'Anek Tamil Variable', sans-serif`;
    pen.fillStyle = colour;
    pen.textAlign = align;
    pen.fillText(words, x, y);
  };
  const caption = (words: string, bottom: Hmm, room: Hmm) => {
    if (!words) return;
    const letters = captionHeight(words, room);
    text(words, paper.width / 2, paper.height - bottom / 2 + letters * 0.35, letters);
  };

  switch (art.from) {
    case 'file': {
      const source = image(art.file!.sha256);
      const size = { width: source.naturalWidth, height: source.naturalHeight };
      if (art.framed) photo(source, size, FILL, FINISHED.cardPhoto, CARD_BORDER.side, CARD_BORDER.top);
      else photo(source, size, FILL, paper);
      break;
    }
    case 'photo':
      photo(image(art.photo.file!.id), art.photo.file!, art.photo.crop!, paper);
      break;
    case 'card':
      photo(image(art.photo.file!.id), art.photo.file!, art.photo.crop!, FINISHED.cardPhoto, CARD_BORDER.side, CARD_BORDER.top);
      caption(art.photo.caption, CARD_BORDER.bottom, FINISHED.cardPhoto.width);
      break;
    case 'strip': {
      const { photo: frame, tops } = stripFrames(paper, art.borders);
      art.photos.forEach(({ file, crop }, space) => photo(image(file!.id), file!, crop!, frame, art.borders.side, tops[space]!));
      caption(art.caption, art.borders.bottom, frame.width);
      break;
    }
    case 'calendar': {
      const { side, top, photo: frame, title, grid, row, column } = CALENDAR_CARD;
      const middle = (day: number) => side + (day + 0.5) * column;
      photo(image(art.photo.file!.id), art.photo.file!, art.photo.crop!, frame, side, top);
      text(MONTHS[art.month - 1]!, side, title, 620, { weight: 700, align: 'left' });
      text(String(art.year), side + frame.width, title, 420, { weight: 400, colour: '#5f5d5a', align: 'right' });
      WEEKDAYS.forEach((letter, day) => text(letter, middle(day), grid, 260, { weight: 600, colour: '#5f5d5a' }));
      monthGrid(art.year, art.month).forEach((week, line) =>
        week.forEach((day, at) => day !== null && text(String(day), middle(at), grid + (line + 1) * row, 330, { colour: at === 0 ? '#b3201a' : '#111' })),
      );
    }
  }

  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', QUALITY));
  const drawn = { width: canvas.width, height: canvas.height };
  // Safari keeps the memory of a canvas until it is made empty
  canvas.width = canvas.height = 0;
  if (!blob) throw new Error('This browser could not draw the print. Try it on a computer.');
  return { jpeg: new Uint8Array(await blob.arrayBuffer()), ...drawn };
}

/** The letters for captions and calendars have to be here before anything is drawn. */
export const loadLetters = () =>
  Promise.all(['400', '500', '600', '700'].flatMap((weight) => [document.fonts.load(`${weight} 20px 'Instrument Sans Variable'`, 'Abc'), document.fonts.load(`${weight} 20px 'Anek Tamil Variable'`, 'அஆ')]));
