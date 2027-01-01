import { describe, expect, it } from 'vitest';
import { FILL } from '~/domain/crop';
import { nextStep, type OrderState } from '~/domain/order-stage';
import { readImageSize } from '~/domain/photo-file';
import { planSheets, type SheetPlace } from '~/domain/sheets';
import { STRIP_BORDERS } from '~/domain/sizes';
import { writeSheetPdf } from '~/lib/sheet-pdf';
import { readFileName } from '~/owner/designs';
import type { Order, OrderItem, OrderPhoto } from '~/owner/orders';
import { artKey, fileFor, freeStrip, piecesOf, type PrintFile, type SetFile } from '~/owner/pieces';

const state = (changes: Partial<OrderState>): OrderState => ({ stage: 'received', payment: 'unpaid', handover: 'delivery', quoteMissing: false, photoMissing: false, proofOpen: false, ...changes });

describe('the main button of an order', () => {
  it.each([
    [{ stage: 'awaiting_message' }, { do: 'move', to: 'received' }],
    [{ quoteMissing: true, proofOpen: true }, { do: 'price' }],
    [{ proofOpen: true }, { do: 'move', to: 'quoted' }],
    [{}, { do: 'pay' }],
    [{ stage: 'quoted' }, { do: 'pay' }],
    [{ stage: 'confirmed' }, { do: 'pay' }],
    [{ stage: 'confirmed', payment: 'paid' }, { do: 'print' }],
    [{ stage: 'in_production', payment: 'paid' }, { do: 'move', to: 'packed' }],
    [{ stage: 'packed', payment: 'paid' }, { do: 'move', to: 'shipped' }],
    [{ stage: 'packed', payment: 'paid', handover: 'pickup' }, { do: 'move', to: 'ready_for_pickup' }],
    [{ stage: 'ready_for_pickup', payment: 'paid', handover: 'pickup' }, { do: 'move', to: 'delivered' }],
    [{ stage: 'delivered', payment: 'paid' }, null],
    [{ stage: 'cancelled' }, null],
  ] satisfies [Partial<OrderState>, ReturnType<typeof nextStep>][])('%o leads to %o', (changes, step) => {
    expect(nextStep(state(changes))).toEqual(step);
  });
});

const photo = (id: string, changes: Partial<OrderPhoto> = {}): OrderPhoto => ({ id, crop: FILL, caption: '', copies: 1, file: { id: `file-${id}`, path: `${id}.jpg`, width: 800, height: 1000 }, deleted: false, ...changes });
const item = (changes: Partial<OrderItem>): OrderItem => ({
  id: 'i', wallId: null, place: 1, kind: 'poster', quantity: 1, price: null, size: null, wide: false, enlarged: false, slug: null, sku: null, title: '', x: null, y: null,
  details: null, picture: null, photos: [], proofs: [], ...changes,
});
const order = (items: OrderItem[], walls: Partial<Order['walls'][number]>[] = []) => ({ id: 'o', items, walls }) as unknown as Order;
const file = (slug: string, madeFor: PrintFile['madeFor'], width: number): PrintFile => ({ slug, madeFor, name: `${slug}.${madeFor}.png`, bytes: 1, sha256: `${slug}-${madeFor}`, width, height: width * 1.41 });

describe('what an order needs from the printer', () => {
  it('counts copies, names places on a wall and picks the right file', () => {
    const files = [file('smoke', 'a3', 3508), file('smoke', 'a6', 1240), file('kratos', 'a6', 1300)];
    const pieces = piecesOf(order([
      item({ id: '3', kind: 'cards', place: 2, photos: [photo('dog', { copies: 3, caption: 'Bruno' }), photo('sea', { copies: 2 })] }),
      item({ id: '1', wallId: 'w', place: 1, size: 'a3', slug: 'smoke', title: 'Smoke' }),
      item({ id: '2', wallId: 'w', place: 2, size: 'a4', slug: 'kratos', title: 'Kratos' }),
      item({ id: '4', kind: 'strip', place: 3, quantity: 2, photos: ['a', 'b', 'c', 'd'].map((id) => photo(id)), details: { caption: 'Goa', borders: { ...STRIP_BORDERS, bottom: 900 } } }),
      item({ id: '5', kind: 'calendar', place: 4, photos: Array.from({ length: 12 }, (_, month) => photo(`m${month}`)), details: { year: 2027 } }),
    ], [{ id: 'w', name: 'Pit Lane', place: 1 }]), files, []);
    expect(pieces.map(({ kind }) => kind).join(' ')).toBe(`a3 a4 ${'card '.repeat(5)}strip strip ${'calendar '.repeat(12)}`.trim());
    expect(pieces.slice(0, 3).map(({ label }) => label)).toEqual(['Pit Lane, print 1: Smoke', 'Pit Lane, print 2: Kratos', 'Polaroid-style: Bruno']);
    expect(pieces[0]!.art).toMatchObject({ file: { sha256: 'smoke-a3' } });
    expect(pieces[1]!.art).toMatchObject({ file: { sha256: 'kratos-a6' } });
    expect(pieces[7]!.art).toMatchObject({ borders: { bottom: 900 } });
    expect(pieces.at(-1)!.art).toMatchObject({ year: 2027, month: 12 });
    // Copies are drawn once
    expect(new Set(pieces.map(artKey)).size).toBe(2 + 2 + 1 + 12);
    expect(fileFor(files, 'smoke', 'a4')!.madeFor).toBe('a3');
    expect(fileFor(files, 'nobody', 'a4')).toBeNull();
  });

  it('prints the gifts of an order: a poster, and a card with a white border', () => {
    const files = [file('smoke', 'a4', 2480), file('smoke', 'a6', 1240)];
    const gift = { slug: 'smoke', title: 'Smoke', price: 0, details: { gift: true } };
    const pieces = piecesOf(order([item({ id: '1', place: 1, size: 'a4', ...gift }), item({ id: '2', kind: 'gift', place: 2, ...gift }), item({ id: '3', kind: 'gift', place: 3, ...gift, slug: 'nobody', title: 'Nobody' })]), files, []);
    expect(pieces.map(({ kind, label }) => `${kind} ${label}`)).toEqual(['a4 Free mystery poster, A4 Smoke', 'card Free surprise print: Smoke', 'card Free surprise print: Nobody']);
    expect(pieces.map(({ art }) => art)).toMatchObject([{ from: 'file', file: { sha256: 'smoke-a4' } }, { from: 'file', file: { sha256: 'smoke-a6' }, framed: true }, { from: 'file', file: null }]);
    expect(pieces[0]!.art).not.toHaveProperty('framed');
  });

  it('prints only the newest proof of a custom design, and turns a wide one', () => {
    const proof = (version: number, width: number, height: number) => ({ id: `p${version}`, version, createdAt: '', approvedAt: null, files: [{ name: `v${version}.png`, bytes: 1, sha256: `v${version}`, width, height, size: 'a4' as const, copies: 2 }] });
    const pieces = piecesOf(order([item({ kind: 'request', proofs: [proof(2, 3508, 2480), proof(1, 2480, 3508)] })]), [], []);
    expect(pieces).toHaveLength(2);
    expect(pieces[0]).toMatchObject({ kind: 'a4', wide: true, art: { file: { sha256: 'v2' } } });
  });

  it('takes a set apart into its sheets, and leaves none out when its files are not known', () => {
    const sheet = (place: number, size: 'a4' | 'a6', width: number, height: number): SetFile => ({ sku: 'COL-1', place, size, title: `Part ${place}`, name: `Boats/0${place}.png`, bytes: 1, sha256: `s${place}`, width, height });
    const set = item({ kind: 'set', quantity: 2, sku: 'COL-1', title: 'Boats', details: { a3: 0, a4: 2, a6: 1, width: 76700, height: 50700 } });
    const pieces = piecesOf(order([set]), [], [sheet(3, 'a6', 1240, 1754), sheet(1, 'a4', 3508, 2480), sheet(2, 'a4', 2480, 3508)]);
    expect(pieces.map(({ kind, wide, label }) => [kind, wide, label])).toEqual([
      ['a4', true, 'Boats, sheet 1: Part 1'], ['a4', false, 'Boats, sheet 2: Part 2'], ['a6', false, 'Boats, sheet 3: Part 3'],
      ['a4', true, 'Boats, sheet 1: Part 1'], ['a4', false, 'Boats, sheet 2: Part 2'], ['a6', false, 'Boats, sheet 3: Part 3'],
    ]);
    const unknown = piecesOf(order([set]), [], []);
    expect(unknown).toHaveLength(6);
    expect(unknown.every(({ art }) => art.from === 'file' && art.file === null)).toBe(true);
  });

  it('fills a free strip with the photos of the order, again when there are fewer than four', () => {
    const strip = freeStrip(order([item({ kind: 'cards', photos: [photo('a'), photo('b'), photo('gone', { file: null })] })]))!;
    expect(strip.kind).toBe('slim');
    expect(strip.art).toMatchObject({ photos: [{ id: 'a' }, { id: 'b' }, { id: 'a' }, { id: 'b' }] });
    expect(freeStrip(order([item({ size: 'a3', slug: 'smoke' })]))).toBeNull();
  });
});

describe('the PDF of a sheet', () => {
  const pieces = [{ kind: 'a4' as const, wide: false }, { kind: 'a4' as const, wide: true }, { kind: 'card' as const, wide: false }, { kind: 'card' as const, wide: false }];
  const art = { a4: { jpeg: Uint8Array.of(0xff, 0xd8, 0xff, 0x00, 0x80), width: 2480, height: 3508 }, card: { jpeg: Uint8Array.of(0xff, 0xd8, 1, 2), width: 645, height: 918 } };
  const [sheet] = planSheets(pieces, { margin: 400 });
  const make = async () => new TextDecoder('latin1').decode(await writeSheetPdf(sheet!.places as SheetPlace<(typeof pieces)[number]>[], ({ kind }) => art[kind], 'Sheet (1), Amma–Appa').arrayBuffer());

  it('is exactly 330.2 × 482.6 mm, and asks not to be scaled', async () => {
    const pdf = await make();
    // 330.2 mm is exactly 13 inches and 482.6 mm is 19, at 72 points an inch
    expect(pdf).toContain('/MediaBox [0 0 936 1368]');
    expect(pdf).toContain('/PrintScaling /None');
    expect(pdf).toContain('/Title (Sheet \\(1\\), Amma-Appa)');
  });

  it('places every piece at its size, turned when it lies on its side, and keeps one copy of a picture', async () => {
    const pdf = await make();
    const mm = (value: number) => Number(((value / 25.4) * 72).toFixed(3));
    const placed = [...pdf.matchAll(/q ([-\d. ]+) cm \/P(\d) Do Q/g)].map(([, matrix, picture]) => [...matrix!.split(' ').slice(0, 4).map(Number), Number(picture)]);
    expect(placed).toEqual([
      [0, mm(210), -mm(297), 0, 0],
      [mm(297), 0, 0, mm(210), 0],
      [0, mm(54.6), -mm(77.75), 0, 1],
      [0, mm(54.6), -mm(77.75), 0, 1],
    ]);
    expect(pdf.match(/\/Subtype \/Image/g)).toHaveLength(2);
  });

  it('has every object where its table says', async () => {
    const pdf = await make();
    const start = Number(/startxref\n(\d+)/.exec(pdf)![1]);
    expect(pdf.slice(start, start + 4)).toBe('xref');
    const starts = [...pdf.slice(start).matchAll(/^(\d{10}) 00000 n/gm)].map(([, at]) => Number(at));
    expect(starts.length).toBeGreaterThan(5);
    starts.forEach((at, index) => expect(pdf.slice(at, at + 8)).toContain(`${index + 1} 0 obj`));
  });
});

describe('print files', () => {
  it('reads the design and the paper from a name', () => {
    expect(readFileName('smoke.a3.png')).toEqual({ slug: 'smoke', madeFor: 'a3' });
    expect(readFileName('Dhoni-7.A6.JPG')).toEqual({ slug: 'dhoni-7', madeFor: 'a6' });
    for (const name of ['smoke.png', 'smoke.a5.png', 'smoke.a3.pdf', '.DS_Store', 'smoke a3.png']) expect(readFileName(name)).toBeNull();
  });

  it('reads the size of a PNG and a JPEG', () => {
    const png = new Uint8Array(24);
    png.set([0x89, 0x50, 0x4e, 0x47, 13, 10, 26, 10]);
    new DataView(png.buffer).setUint32(16, 3508);
    new DataView(png.buffer).setUint32(20, 4961);
    expect(readImageSize(png)).toEqual({ width: 3508, height: 4961 });
    expect(readImageSize(Uint8Array.of(0xff, 0xd8, 0xff, 0xc0, 0, 11, 8, 0, 100, 0, 80, 1))).toEqual({ width: 80, height: 100 });
    expect(readImageSize(new Uint8Array(30))).toBeNull();
  });
});
