import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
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
import type { Collection, Product } from '~/domain/catalogue';
import { checkFit, describeFit } from '~/domain/fit';
import { formatRupees, type Paise } from '~/domain/money';
import { priceWall, type ShopRules } from '~/domain/pricing';
import { POSTER_LABEL, type PosterSize } from '~/domain/sizes';
import { SPACES, type Space } from '~/domain/space';
import { formatCm, formatSizeCm } from '~/domain/units';
import { EMPTY_WALL, fillWall, layoutWall, widestSet, type Gap, type WallTemplate } from '~/domain/walls';
import { useStudio, withPrints } from '~/lib/use-studio';
import type { WallState } from '~/lib/wall-link';
import { RedoIcon, UndoIcon } from './icons';
import { PrintsPanel } from './prints-panel';
import { SavePanel } from './save-panel';
import { SpacePanel } from './space-panel';
import styles from './wall-editor.module.css';
import { WallStage, type HungPrint } from './wall-stage';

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
  /** The price and the main button. They get the wall as it is now. */
  children: (wall: WallState) => ReactNode;
}

/** The Wall Studio: the wall, and everything that changes it. */
export function WallEditor({ wall, layouts, collections, rules, products, heading, lead, initial, onChange, children }: WallEditorProps) {
  const studio = useStudio(initial, onChange);
  const { state, change, tell } = studio;
  const { designs, gap, selected, space, free } = state;
  const [tab, setTab] = useState<Tab>('prints');
  const panel = useRef<HTMLDivElement>(null);

  const bySlug = new Map(products.map((product) => [product.slug, product]));
  const titleOf = (slug: string | undefined) => bySlug.get(slug ?? '')?.title ?? '';
  const sizes = sizesOf(wall, free);
  const layout = layoutOf(wall, state);
  const start = free ? boundsOf(free) : placeSet(layout.size, space);
  const hung = layout.prints.flatMap((print, index): HungPrint[] => {
    const product = bySlug.get(designs[index] ?? '');
    if (!product) return [];
    const x = start.x + print.x;
    const y = start.y + print.y;
    const what = `${product.title}, ${POSTER_LABEL[print.size]}, ${formatRupees(rules.poster[print.size])}`;
    const label = free
      ? `${what}, ${formatCm(x)} cm from the left, ${formatCm(y)} cm from the top`
      : `Swap the ${positionName(wall, index)} print: ${what}`;
    return [{ ...print, x, y, product, label }];
  });

  const fits = checkFit(
    free && free.length > 0 ? { width: start.x + layout.size.width, height: start.y + layout.size.height } : layout.size,
    space,
  );
  const place = SPACES[space.over].label.toLowerCase();
  const fitText =
    designs.length === 0
      ? 'An empty wall. Add your first poster.'
      : !fits.fits
        ? `${describeFit(fits)} for this ${place}`
        : `${formatSizeCm(layout.size)}. ${free ? 'Fits.' : `Fits, ${formatCm(fits.freeEachSide)} cm free each side`}`;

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
  function hang(prints: readonly FreePrint[], choose: number, text: string, shown = false) {
    const before = priceWall(wall, sizes, rules).saving;
    const after = priceWall(wall, sizesOf(wall, prints), rules).saving;
    const lost = before > 0 && after === 0;
    change(withPrints(prints, choose), lost ? `${text} The ${formatRupees(before)} set saving ended.` : text, {
      shown: shown || lost,
    });
  }

  function arrangeFreely() {
    const prints = freeSet(wall, designs, gap, space);
    change(withPrints(prints, selected), 'Now every poster moves. Drag it, or tap Move.', { shown: true });
    focusPanel();
  }

  function drop(index: number, { x, y }: { x: number; y: number }) {
    if (!free) return;
    const print = { ...free[index]!, x, y };
    const problem = checkPlace(print, free, space, index);
    if (problem) {
      const why = problem.reason === 'outside' ? 'that is outside the wall' : `it covers ${titleOf(free[problem.with]!.design)}`;
      return tell(`Moved back: ${why}.`);
    }
    const next = free.map((other, at) => (at === index ? print : other));
    change(withPrints(next, index), `${titleOf(print.design)} is ${formatCm(x)} cm from the left, ${formatCm(y)} cm from the top.`);
  }

  function nudge(index: number, dx: number, dy: number) {
    if (!free) return;
    const print = nudgePlace(free[index]!, dx, dy, space);
    if (print.x === free[index]!.x && print.y === free[index]!.y) return tell('That is the edge of the wall.');
    const problem = checkPlace(print, free, space, index);
    if (problem?.reason === 'overlap') return tell(`${titleOf(free[problem.with]!.design)} is in the way.`);
    if (problem) return tell('That is outside the wall.');
    const next = free.map((other, at) => (at === index ? print : other));
    change(withPrints(next, index), `${formatCm(print.x)} cm from the left, ${formatCm(print.y)} cm from the top.`, {
      run: `nudge-${index}`,
    });
  }

  function resize(size: PosterSize) {
    if (!free) return;
    const print = resizePrint(free, selected, size, space);
    if (!print) return tell(`No room for ${POSTER_LABEL[size]} here. Move it first.`);
    hang(free.map((other, at) => (at === selected ? print : other)), selected, `${titleOf(print.design)} is now ${POSTER_LABEL[size]}.`);
  }

  /** Hangs one more print in the first free space, or says that there is none. */
  function add(design: string, size: PosterSize, choose: boolean) {
    if (!free) return;
    if (free.length >= MOST_PRINTS) return tell(`A wall holds ${MOST_PRINTS} posters at most.`);
    const spot = findFreePlace(size, free, space);
    if (!spot) return tell(`No free space for ${POSTER_LABEL[size]}. Move or remove a poster first.`);
    hang([...free, { design, size, ...spot }], choose ? free.length : -1, `${titleOf(design)} is on the wall.`);
  }

  function remove(index: number) {
    if (!free) return;
    hang(free.filter((_, at) => at !== index), -1, `${titleOf(free[index]!.design)} is off the wall.`);
    focusPanel();
  }

  function swapIn(product: Product) {
    const text = free
      ? `${product.title} is on the wall now.`
      : `${product.title} is now the ${positionName(wall, selected)} print.`;
    putDesigns(designs.map((slug, slot) => (slot === selected ? product.slug : slug)), text);
  }

  function putDesigns(next: readonly string[], text: string) {
    change({ designs: next, free: free && free.map((print, slot) => ({ ...print, design: next[slot]! })) }, text);
  }

  function changeGap(next: Gap) {
    change({ gap: next }, `The wall is now ${formatCm(layoutWall(wall.rows, next).size.width)} cm wide.`);
  }

  function changeSpace(next: Space, run: string | null = null) {
    change({ space: next, free: free && moveIntoSpace(free, next) }, `The space is now ${formatSizeCm(next)}.`, { run });
  }

  const themes = collections.flatMap(({ slug, name }) => {
    const filled = fillWall(sizes, products.filter((product) => product.collections.includes(slug)));
    return filled && sizes.length > 0 ? { slug, name, filled } : [];
  });

  function onTabKey(event: KeyboardEvent) {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
    if (!step) return;
    event.preventDefault();
    const at = TABS.findIndex(({ id }) => id === tab);
    const next = TABS[(at + step + TABS.length) % TABS.length]!.id;
    setTab(next);
    document.getElementById(`tab-${next}`)?.focus();
  }

  return (
    <section className={styles.hero} aria-labelledby="wall-title">
      <div className={styles.intro}>
        <h1 id="wall-title">{heading}</h1>
        <p className={styles.lead}>{lead}</p>
        <nav aria-label="Layouts" className={styles.chips}>
          {[...layouts, { slug: EMPTY_WALL.slug, name: 'Empty wall', price: null }].map(({ slug, name, price }) => (
            <Link key={slug} ref={slug === wall.slug ? showInRow : undefined} to={`/wall/${slug}`} aria-current={slug === wall.slug ? 'page' : undefined} preventScrollReset>
              {name} {price !== null && <span>{formatRupees(price)}</span>}
            </Link>
          ))}
        </nav>
      </div>

      <WallStage
        space={space}
        prints={hung}
        selected={selected}
        free={free}
        highest={placeSet(widestSet(wall), space).y}
        firstDesigns={initial.designs}
        onSelect={(index) => {
          studio.select(index);
          if (index >= 0) setTab('prints');
        }}
        onDrop={drop}
        onNudge={nudge}
        onRemove={remove}
      >
        <button type="button" aria-label="Undo" disabled={!studio.undo} onClick={() => studio.undo?.()}>
          <UndoIcon />
        </button>
        <button type="button" aria-label="Redo" disabled={!studio.redo} onClick={() => studio.redo?.()}>
          <RedoIcon />
        </button>
        <div className={styles.says}>
          {!studio.notice.shown && <p data-bad={!fits.fits || undefined}>{fitText}</p>}
          <p role="status" className={studio.notice.shown ? styles.notice : 'visually-hidden'}>
            {studio.notice.text}
          </p>
        </div>
      </WallStage>

      <div className={styles.panel}>
        <div role="tablist" aria-label="Change the wall" tabIndex={-1} className={styles.tabs} onKeyDown={onTabKey}>
          {TABS.map(({ id, name }) => (
            <button key={id} id={`tab-${id}`} type="button" role="tab" aria-selected={tab === id} aria-controls="wall-panel" tabIndex={tab === id ? 0 : -1} onClick={() => setTab(id)}>
              {name}
            </button>
          ))}
        </div>
        <div ref={panel} id="wall-panel" role="tabpanel" aria-labelledby={`tab-${tab}`} tabIndex={-1} className={styles.content}>
          {tab === 'prints' && (
            <PrintsPanel
              products={products}
              rules={rules}
              designs={designs}
              sizes={sizes}
              selected={selected}
              free={free !== null}
              themes={themes}
              onArrange={arrangeFreely}
              onSwap={swapIn}
              onAdd={(product, size) => add(product.slug, size, false)}
              onCopy={() => add(designs[selected]!, sizes[selected]!, true)}
              onRemove={() => remove(selected)}
              onResize={resize}
              onNudge={(dx, dy) => nudge(selected, dx, dy)}
              onDone={() => {
                studio.select(-1);
                focusPanel();
              }}
              onFill={(name, filled) => putDesigns(filled, `The wall is now all ${name}.`)}
            />
          )}
          {tab === 'space' && (
            <SpacePanel wall={wall} space={space} gap={free ? null : gap} onSpace={changeSpace} onGap={changeGap} />
          )}
          {tab === 'save' && (
            <SavePanel
              wall={wall}
              state={state}
              layout={layout}
              start={fits.fits ? start : null}
              titles={designs.map(titleOf)}
              price={priceWall(wall, sizes, rules).total}
              openDraft={initial.draft}
            />
          )}
        </div>
        {children(state)}
      </div>
    </section>
  );
}
