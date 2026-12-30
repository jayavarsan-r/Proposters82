import { lazy, Suspense, useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { Link } from 'react-router';
import {
  boundsOf,
  checkPlace,
  findFreePlace,
  freeSet,
  layoutOf,
  MOST_PRINTS,
  moveIntoSpace,
  nudgePlace,
  placeSet,
  resizePrint,
  sizesOf,
  type FreePrint,
} from '~/domain/arrange';
import { isListed, type Collection, type Product } from '~/domain/catalogue';
import { checkFit, describeFit } from '~/domain/fit';
import { formatRupees, type Paise } from '~/domain/money';
import { posterPrice, priceWall, type ShopRules } from '~/domain/pricing';
import { POSTER_LABEL, type PosterSize } from '~/domain/sizes';
import { SPACES, type Space } from '~/domain/space';
import { nextLook, tidyWalls } from '~/domain/tidy';
import { formatCm, formatSizeCm } from '~/domain/units';
import { EMPTY_WALL, fillWall, layoutWall, widestSet, type Gap, type WallTemplate } from '~/domain/walls';
import { findDesign } from '~/lib/own-photos';
import { useStudio, withPrints } from '~/lib/use-studio';
import type { WallState } from '~/lib/wall-link';
import { PlusIcon, RedoIcon, ShuffleIcon, UndoIcon } from './icons';
import { PrintsPanel } from './prints-panel';
import { SavePanel } from './save-panel';
import { SpacePanel } from './space-panel';
import styles from './wall-editor.module.css';
import { WallStage, type HungPrint } from './wall-stage';

/** Loads only when someone hangs an own photo. */
const OwnPhotoDialog = lazy(() => import('./own-photo-dialog'));

const COLUMNS: Record<number, string[]> = { 2: ['left', 'right'], 3: ['left', 'centre', 'right'] };
const ROWS: Record<number, string[]> = { 1: [''], 2: ['top', 'bottom'] };

/** Which print people mean, in words: "left", "top centre". Unusual walls count: "number 5". */
function positionName(wall: WallTemplate, slot: number): string {
  let before = 0;
  for (const [index, row] of wall.rows.entries()) {
    if (slot < before + row.length) {
      const vertical = ROWS[wall.rows.length]?.[index];
      const across = COLUMNS[row.length]?.[slot - before];
      if (vertical !== undefined && across) return `${vertical} ${across}`.trim();
      break;
    }
    before += row.length;
  }
  return `number ${slot + 1}`;
}

/** Brings the open layout into view in its row, which can be wider than the screen. */
function showInRow(link: HTMLAnchorElement | null) {
  const row = link?.parentElement;
  if (!row) return;
  const place = link.getBoundingClientRect();
  const frame = row.getBoundingClientRect();
  row.scrollLeft += place.left - frame.left - (frame.width - place.width) / 2;
}

const TABS = [
  { id: 'prints', name: 'Posters' },
  { id: 'space', name: 'Wall' },
  { id: 'save', name: 'Save and share' },
] as const;
type Tab = (typeof TABS)[number]['id'];

interface WallEditorProps {
  wall: WallTemplate;
  /** Every ready wall, to change to another one. */
  layouts: readonly { slug: string; name: string; price: Paise }[];
  collections: readonly Collection[];
  rules: ShopRules;
  products: Product[];
  heading: ReactNode;
  lead: ReactNode;
  initial: WallState & { draft: string | null };
  onChange: (next: WallState) => void;
  /** The owner makes a ready wall in the portal: without other walls, own photos and saving in the browser. */
  portal?: boolean;
  /** The price and the main button. They get the wall as it is now. */
  children: (wall: WallState) => ReactNode;
}

/** The Wall Studio: the wall, and everything that changes it. */
export function WallEditor({ wall, layouts, collections, rules, products, heading, lead, initial, onChange, portal = false, children }: WallEditorProps) {
  const studio = useStudio(initial, onChange);
  const { state, change, tell } = studio;
  const { designs, gap, selected, space, free, tidy } = state;
  const byHand = free !== null && !tidy;
  const tabs = portal ? TABS.filter(({ id }) => id !== 'save') : TABS;
  const [tab, setTab] = useState<Tab>('prints');
  const panel = useRef<HTMLDivElement>(null);

  // "swap" puts the photo in the place of the chosen print, "new" hangs one more in this size
  const [ownPhoto, setOwnPhoto] = useState<{ size: PosterSize; to: 'swap' | 'new' } | null>(null);

  const bySlug = { get: (slug: string) => findDesign(slug, products) };
  const titleOf = (slug: string | undefined) => bySlug.get(slug ?? '')?.title ?? '';
  const sizes = sizesOf(wall, free);
  const layout = layoutOf(wall, state);
  const start = free ? boundsOf(free) : placeSet(layout.size, space);
  const placed = free ?? freeSet(wall, designs, gap, space);
  const hung = layout.prints.flatMap((print, index): HungPrint[] => {
    const product = bySlug.get(designs[index] ?? '');
    if (!product) return [];
    const x = start.x + print.x;
    const y = start.y + print.y;
    const what = `${product.title}, ${POSTER_LABEL[print.size]}, ${formatRupees(posterPrice(print.size, rules, product))}`;
    const label = free
      ? `${what}, ${formatCm(x)} cm from the left, ${formatCm(y)} cm from the top`
      : `Swap the ${positionName(wall, index)} print: ${what}`;
    return [{ ...print, x, y, product, label }];
  });

  const fits = checkFit(
    byHand && free.length > 0 ? { width: start.x + layout.size.width, height: start.y + layout.size.height } : layout.size,
    space,
  );
  const place = SPACES[space.over].label.toLowerCase();
  const fitText =
    designs.length === 0
      ? 'An empty wall. Add your first poster.'
      : !fits.fits
        ? `${describeFit(fits)} for this ${place}`
        : `${formatSizeCm(layout.size)}. ${byHand ? 'Fits.' : `Fits, ${formatCm(fits.freeEachSide)} cm free each side`}`;

  useEffect(() => {
    function onKeyDown(event: globalThis.KeyboardEvent) {
      if (!(event.metaKey || event.ctrlKey) || event.altKey) return;
      const typing = event.target instanceof HTMLInputElement && event.target.type !== 'radio';
      const key = event.key.toLowerCase();
      const step = key === 'y' || (key === 'z' && event.shiftKey) ? studio.redo : key === 'z' ? studio.undo : null;
      if (typing || !step) return;
      event.preventDefault();
      step();
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  /** After a button took itself away, the keyboard goes on from the panel and not from the top. */
  const focusPanel = () => requestAnimationFrame(() => panel.current?.focus({ preventScroll: true }));

  /** One step with free prints. Says so when it ends the set saving. */
  function hang(prints: readonly FreePrint[], choose: number, text: string, more: Partial<WallState> & { shown?: boolean } = {}) {
    const { shown = false, ...part } = more;
    const before = priceWall(wall, sizes, rules).saving;
    const after = priceWall(wall, sizesOf(wall, prints), rules).saving;
    const lost = before > 0 && after === 0;
    change({ ...withPrints(prints, choose), ...part }, lost ? `${text} The ${formatRupees(before)} set saving ended.` : text, {
      shown: shown || lost,
    });
  }

  const noRoom = () =>
    tell(`No room for that on ${space.over === 'door' ? 'this door' : `a ${formatSizeCm(space)} wall`}. Make it bigger under “Wall”, or pick a smaller size.`);

  /** Hangs these prints and lines all of them up again. */
  function arrange(prints: readonly Pick<FreePrint, 'design' | 'size'>[], choose: number, text: string, next: Partial<Pick<WallState, 'gap' | 'space'>> = {}) {
    const [look] = tidyWalls(prints, next.gap ?? gap, next.space ?? space);
    if (!look) return noRoom();
    hang(look.prints, choose, text, { ...next, space: look.space, tidy: true });
  }

  function shuffle() {
    const look = nextLook(tidyWalls(placed, gap, space), placed);
    if (!look) return noRoom();
    hang(look.prints, selected, byHand ? 'Everything is lined up again.' : 'A new arrangement.', { space: look.space, tidy: true });
  }

  /** Two prints change places. Each keeps the size of the place it goes to. */
  function trade(from: number, to: number) {
    const [a, b] = [placed[from]!, placed[to]!];
    const sold = (print: FreePrint, size: PosterSize) => bySlug.get(print.design)?.sizes.includes(size);
    for (const [print, size] of [[a, b.size], [b, a.size]] as const) {
      if (!sold(print, size)) return tell(`${titleOf(print.design)} does not come in ${POSTER_LABEL[size]}.`);
    }
    const text = `${titleOf(a.design)} and ${titleOf(b.design)} changed places.`;
    const next = designs.map((slug, at) => (at === from ? b.design : at === to ? a.design : slug));
    change({ designs: next, selected: to, free: free && free.map((print, at) => ({ ...print, design: next[at]! })) }, text);
  }

  function drop(index: number, { x, y }: { x: number; y: number }, over: number) {
    if (over >= 0) return trade(index, over);
    const print = { ...placed[index]!, x, y };
    const problem = checkPlace(print, placed, space, index);
    if (problem) {
      const why = problem.reason === 'outside' ? 'that is outside the wall' : `it covers ${titleOf(placed[problem.with]!.design)}`;
      return tell(`Moved back: ${why}.`);
    }
    const next = placed.map((other, at) => (at === index ? print : other));
    const where = `${titleOf(print.design)} is ${formatCm(x)} cm from the left, ${formatCm(y)} cm from the top.`;
    hang(next, index, byHand ? where : 'Now you place them by hand. “Tidy up” lines them up again.', { tidy: false, shown: !byHand });
  }

  function nudge(index: number, dx: number, dy: number) {
    const print = nudgePlace(placed[index]!, dx, dy, space);
    if (print.x === placed[index]!.x && print.y === placed[index]!.y) return tell('That is the edge of the wall.');
    const problem = checkPlace(print, placed, space, index);
    if (problem?.reason === 'overlap') return tell(`${titleOf(placed[problem.with]!.design)} is in the way.`);
    if (problem) return tell('That is outside the wall.');
    const next = placed.map((other, at) => (at === index ? print : other));
    change({ ...withPrints(next, index), tidy: false }, `${formatCm(print.x)} cm from the left, ${formatCm(print.y)} cm from the top.`, {
      run: `nudge-${index}`,
    });
  }

  function resize(size: PosterSize) {
    const old = placed[selected]!;
    const text = `${titleOf(old.design)} is now ${POSTER_LABEL[size]}.`;
    if (!byHand) return arrange(placed.map((print, at) => (at === selected ? { ...print, size } : print)), selected, text);
    const print = resizePrint(placed, selected, size, space);
    if (!print) return tell(`No room for ${POSTER_LABEL[size]} here. Move it first, or tap “Tidy up”.`);
    hang(placed.map((other, at) => (at === selected ? print : other)), selected, text);
  }

  /** Every print in one size, as far as its file allows. */
  function resizeAll(size: PosterSize) {
    const next = placed.map((print) => (bySlug.get(print.design)?.sizes.includes(size) ? { ...print, size } : print));
    const kept = next.filter((print) => print.size !== size).length;
    arrange(next, -1, kept === 0 ? `All posters are ${POSTER_LABEL[size]} now.` : `${next.length - kept} posters are ${POSTER_LABEL[size]} now. ${kept} ${kept === 1 ? 'does' : 'do'} not come in it.`);
  }

  /** Hangs one more print. The others make room for it, unless they were placed by hand. */
  function add(design: string, size: PosterSize, choose: boolean) {
    if (placed.length >= MOST_PRINTS) return tell(`A wall holds ${MOST_PRINTS} posters at most.`);
    const text = `${titleOf(design)} is on the wall.`;
    const chosen = choose ? placed.length : -1;
    if (!byHand) return arrange([...placed, { design, size }], chosen, text);
    const spot = findFreePlace(size, placed, space);
    if (!spot) return tell(`No free space for ${POSTER_LABEL[size]}. “Tidy up” makes room.`);
    hang([...placed, { design, size, ...spot }], chosen, text);
  }

  function remove(index: number) {
    const left = placed.filter((_, at) => at !== index);
    const text = `${titleOf(placed[index]!.design)} is off the wall.`;
    if (byHand) hang(left, -1, text);
    else arrange(left, -1, text);
    focusPanel();
  }

  function swapIn(product: Pick<Product, 'slug' | 'title'>) {
    const text = free
      ? `${product.title} is on the wall now.`
      : `${product.title} is now the ${positionName(wall, selected)} print.`;
    putDesigns(designs.map((slug, slot) => (slot === selected ? product.slug : slug)), text);
  }

  function putDesigns(next: readonly string[], text: string) {
    change({ designs: next, free: free && free.map((print, slot) => ({ ...print, design: next[slot]! })) }, text);
  }

  function changeGap(next: Gap) {
    if (free) return arrange(free, selected, `The gap is now ${formatCm(next)} cm.`, { gap: next });
    change({ gap: next }, `The wall is now ${formatCm(layoutWall(wall.rows, next).size.width)} cm wide.`);
  }

  function changeSpace(next: Space, run: string | null = null) {
    const text = `The space is now ${formatSizeCm(next)}.`;
    const [look] = free && tidy ? tidyWalls(free, gap, next) : [];
    if (look) return change({ ...withPrints(look.prints, selected), space: look.space }, text, { run });
    change({ space: next, free: free && moveIntoSpace(free, next) }, text, { run });
  }

  const listed = products.filter(isListed);
  const themes = collections.flatMap(({ slug, name }) => {
    const designsOf = listed.filter((product) => product.collections.includes(slug));
    return designsOf.length > 0 ? { slug, name, filled: sizes.length > 0 ? fillWall(sizes, designsOf) : null } : [];
  });

  function onTabKey(event: KeyboardEvent) {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
    if (!step) return;
    event.preventDefault();
    const at = tabs.findIndex(({ id }) => id === tab);
    const next = tabs[(at + step + tabs.length) % tabs.length]!.id;
    setTab(next);
    document.getElementById(`tab-${next}`)?.focus();
  }

  return (
    <section className={styles.hero} data-portal={portal || undefined} aria-labelledby="wall-title">
      <div className={styles.intro}>
        <h1 id="wall-title">{heading}</h1>
        <p className={styles.lead}>{lead}</p>
        {!portal && <nav aria-label="Layouts" className={styles.chips}>
          {[...layouts, { slug: EMPTY_WALL.slug, name: 'Empty wall', price: null }].map(({ slug, name, price }) => (
            <Link key={slug} ref={slug === wall.slug ? showInRow : undefined} to={`/wall/${slug}`} aria-current={slug === wall.slug ? 'page' : undefined} preventScrollReset>
              {name} {price !== null && <span>{formatRupees(price)}</span>}
            </Link>
          ))}
        </nav>}
      </div>

      <WallStage
        space={space}
        prints={hung}
        selected={selected}
        movable={placed}
        byHand={byHand}
        highest={free ? null : placeSet(widestSet(wall), space).y}
        firstDesigns={initial.designs}
        onSelect={(index) => {
          studio.select(index);
          if (index >= 0) setTab('prints');
        }}
        onDrop={drop}
        onNudge={nudge}
        onRemove={remove}
      >
        <div className={styles.says}>
          {!studio.notice.shown && <p data-bad={!fits.fits || undefined}>{fitText}</p>}
          <p role="status" className={studio.notice.shown ? styles.notice : 'visually-hidden'}>
            {studio.notice.text}
          </p>
        </div>
        <div className={styles.tools} role="toolbar" aria-label="Arrange the wall">
          <button type="button" className={styles.round} aria-label="Undo" disabled={!studio.undo} onClick={() => studio.undo?.()}>
            <UndoIcon />
          </button>
          <button type="button" className={styles.round} aria-label="Redo" disabled={!studio.redo} onClick={() => studio.redo?.()}>
            <RedoIcon />
          </button>
          <button type="button" className={styles.tool} disabled={designs.length < 2} onClick={shuffle}>
            <ShuffleIcon />
            {byHand ? 'Tidy up' : 'Shuffle'}
          </button>
          <button
            type="button"
            className={styles.tool}
            aria-pressed={selected < 0 && tab === 'prints'}
            onClick={() => {
              studio.select(-1);
              setTab('prints');
            }}
          >
            <PlusIcon />
            Add poster
          </button>
        </div>
      </WallStage>

      <div className={styles.panel}>
        <div role="tablist" aria-label="Change the wall" tabIndex={-1} className={styles.tabs} onKeyDown={onTabKey}>
          {tabs.map(({ id, name }) => (
            <button key={id} id={`tab-${id}`} type="button" role="tab" aria-selected={tab === id} aria-controls="wall-panel" tabIndex={tab === id ? 0 : -1} onClick={() => setTab(id)}>
              {name}
            </button>
          ))}
        </div>
        <div ref={panel} id="wall-panel" role="tabpanel" aria-labelledby={`tab-${tab}`} tabIndex={-1} className={styles.content}>
          {tab === 'prints' && (
            <PrintsPanel
              products={listed}
              rules={rules}
              designs={designs}
              sizes={sizes}
              selected={selected}
              themes={themes}
              onSwap={swapIn}
              onAdd={(product, size) => add(product.slug, size, false)}
              onCopy={() => add(designs[selected]!, sizes[selected]!, true)}
              onRemove={() => remove(selected)}
              onResize={resize}
              onResizeAll={resizeAll}
              onNudge={(dx, dy) => nudge(selected, dx, dy)}
              onDone={() => {
                studio.select(-1);
                focusPanel();
              }}
              onFill={(name, filled) => putDesigns(filled, `The wall is now all ${name}.`)}
              onOwnPhoto={portal ? undefined : (size) => setOwnPhoto({ size, to: selected >= 0 ? 'swap' : 'new' })}
            />
          )}
          {tab === 'space' && (
            <SpacePanel wall={wall} space={space} gap={byHand ? null : gap} onSpace={changeSpace} onGap={changeGap} />
          )}
          {tab === 'save' && (
            <SavePanel
              wall={wall}
              state={state}
              layout={layout}
              start={fits.fits ? start : null}
              titles={designs.map(titleOf)}
              price={priceWall(wall, sizes, rules, designs.map((slug) => bySlug.get(slug))).total}
              openDraft={initial.draft}
            />
          )}
        </div>
        {children(state)}
      </div>
      {ownPhoto && (
        <Suspense>
          <OwnPhotoDialog
            size={ownPhoto.size}
            design={ownPhoto.to === 'swap' ? designs[selected] : undefined}
            onDone={(design) => {
              setOwnPhoto(null);
              if (design && ownPhoto.to === 'swap') swapIn({ slug: design, title: 'Your photo' });
              else if (design) add(design, ownPhoto.size, false);
              focusPanel();
            }}
          />
        </Suspense>
      )}
    </section>
  );
}
