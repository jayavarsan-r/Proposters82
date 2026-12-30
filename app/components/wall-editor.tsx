import { useState, type CSSProperties, type ReactNode } from 'react';
import { Link } from 'react-router';
import type { Collection, Product } from '~/domain/catalogue';
import { checkFit } from '~/domain/fit';
import { formatRupees, type Paise } from '~/domain/money';
import { POSTER_LABEL, type PosterSize } from '~/domain/sizes';
import { formatCm, mm } from '~/domain/units';
import { fillWall, GAPS, layoutWall, slotSizes, type Gap, type WallTemplate } from '~/domain/walls';
import { PAINTS, setPaint, usePaint } from '~/lib/paint';
import type { WallState } from '~/lib/wall-link';
import { Furniture, ROOM } from './furniture';
import styles from './wall-editor.module.css';

/** Every wall ends at the same height above the desk, however tall it is. */
const PRINTS_END = mm(465);
const SPACE_ABOVE = mm(45);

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

interface WallEditorProps {
  wall: WallTemplate;
  /** Every ready wall, to change to another one. */
  layouts: readonly { slug: string; name: string; price: Paise }[];
  collections: readonly Collection[];
  prices: Record<PosterSize, Paise>;
  products: Product[];
  heading: ReactNode;
  lead: ReactNode;
  initial: WallState;
  onChange?: (next: WallState) => void;
  /** The price and the main button. They get the wall as it is now. */
  children: (wall: WallState) => ReactNode;
}

/** The wall and everything that changes it. The home page and the studio both use it. */
export function WallEditor({
  wall,
  layouts,
  collections,
  prices,
  products,
  heading,
  lead,
  initial,
  onChange,
  children,
}: WallEditorProps) {
  const [state, setState] = useState(initial);
  const { designs, gap, selected } = state;
  const [announcement, setAnnouncement] = useState('');
  const paint = usePaint();

  const layout = layoutWall(wall.rows, gap);
  // The piece of room on show. A tall wall needs more of it, for its widest gap, so nothing jumps.
  const more = Math.max(0, layoutWall(wall.rows, GAPS[GAPS.length - 1]!).size.height + SPACE_ABOVE - PRINTS_END);
  const view = { width: mm(ROOM.width), height: mm(ROOM.height) + more };
  const acrossView = (value: number) => `${(value / view.width) * 100}%`;
  const downView = (value: number) => `${((value + more) / view.height) * 100}%`;
  const themes = collections.flatMap(({ slug, name }) => {
    const filled = fillWall(slotSizes(wall), products.filter((product) => product.collections.includes(slug)));
    return filled ? { slug, name, filled } : [];
  });

  const fit = checkFit(layout.size, { width: mm(ROOM.deskWidth) });
  const bySlug = new Map(products.map((product) => [product.slug, product]));
  const design = (slot: number) => bySlug.get(designs[slot] ?? '');
  const selectedSize = layout.prints[selected]?.size ?? 'a4';
  const choices = products.filter(
    ({ slug, sizes }) => !designs.includes(slug) && sizes.includes(selectedSize),
  );
  const setLeft = (view.width - layout.size.width) / 2;
  const setTop = PRINTS_END - layout.size.height;

  function change(part: Partial<WallState>) {
    const next = { ...state, ...part };
    setState(next);
    onChange?.(next);
  }

  function swapIn(product: Product) {
    change({ designs: designs.map((slug, slot) => (slot === selected ? product.slug : slug)) });
    setAnnouncement(`${product.title} is now the ${positionName(wall, selected)} print.`);
  }

  function fill(theme: string, filled: string[]) {
    change({ designs: filled });
    setAnnouncement(`The wall is now all ${theme}.`);
  }

  function changeGap(next: Gap) {
    change({ gap: next });
    const { width } = layoutWall(wall.rows, next).size;
    setAnnouncement(`The wall is now ${formatCm(width)} cm wide.`);
  }

  return (
    <section className={styles.hero} aria-labelledby="wall-title">
      <div className={styles.intro}>
        <h1 id="wall-title">{heading}</h1>
        <p className={styles.lead}>{lead}</p>
        <nav aria-label="Layouts" className={styles.chips}>
          {layouts.map(({ slug, name, price }) => (
            <Link key={slug} ref={slug === wall.slug ? showInRow : undefined} to={`/wall/${slug}`} aria-current={slug === wall.slug ? 'page' : undefined} preventScrollReset>
              {name} <span>{formatRupees(price)}</span>
            </Link>
          ))}
        </nav>
      </div>

      <div className={styles.room}>
        <div className={styles.scene} style={{ aspectRatio: `${view.width} / ${view.height}`, '--tall': view.height / view.width } as CSSProperties}>
          <svg className={styles.furniture} viewBox={`0 ${-more / 100} ${ROOM.width} ${view.height / 100}`} aria-hidden="true">
            <Furniture />
          </svg>
          {layout.prints.map((print, slot) => {
            const product = design(slot);
            if (!product) return null;
            return (
              <button
                key={slot}
                type="button"
                className={styles.print}
                aria-pressed={slot === selected}
                aria-label={`Swap the ${positionName(wall, slot)} print: ${product.title}, ${POSTER_LABEL[print.size]}, ${formatRupees(prices[print.size])}`}
                onClick={() => change({ selected: slot })}
                style={{
                    left: acrossView(setLeft + print.x),
                    top: downView(setTop + print.y),
                    width: acrossView(print.width),
                    height: `${(print.height / view.height) * 100}%`,
                }}
              >
                <img
                  key={product.slug}
                  className={product.slug === initial.designs[slot] ? undefined : styles.swapped}
                  src={product.image}
                  alt=""
                  fetchPriority="high"
                />
              </button>
            );
          })}
          <div
            className={styles.ruler}
            style={{
              left: acrossView(setLeft),
              width: acrossView(layout.size.width),
              top: downView(PRINTS_END + mm(48)),
            }}
          >
            <p className={styles.measure}>
              {formatCm(layout.size.width)} cm
            </p>
          </div>
          {fit.fits && (
            <p className={styles.fit} style={{ top: downView(mm(560)) }}>
              Fits, {formatCm(fit.freeEachSide)} cm free each side
            </p>
          )}
        </div>
      </div>

      <div className={styles.panel}>
        {themes.length > 0 && (
          <div className={styles.fill}>
            <h2 id="fill-title" className={styles.label}>
              Fill the wall with
            </h2>
            <ul aria-labelledby="fill-title" className={styles.chips}>
              {themes.map(({ slug, name, filled }) => (
                <li key={slug}>
                  <button type="button" onClick={() => fill(name, filled)}>
                    {name}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}
        <div className={styles.tray}>
          <h2 id="tray-title" className={styles.label}>
            Swap {design(selected)?.title}, {POSTER_LABEL[selectedSize]}, for
          </h2>
          <ul aria-labelledby="tray-title">
            {choices.map((product) => (
              <li key={product.slug}>
                <button type="button" onClick={() => swapIn(product)} aria-label={product.title} title={product.title}>
                  <img src={product.imageSmall} alt="" loading="lazy" width="210" height="297" />
                </button>
              </li>
            ))}
          </ul>
        </div>

        <div className={styles.options}>
          <fieldset className={styles.paints}>
            <legend>Wall colour</legend>
            <span className={styles.caption} aria-hidden="true">
              Wall colour
            </span>
            {PAINTS.map(({ id, name }) => (
              <label key={id} data-paint-chip={id} title={name}>
                <input type="radio" name="paint" checked={paint === id} onChange={() => setPaint(id)} />
                <span className="visually-hidden">{name}</span>
              </label>
            ))}
          </fieldset>
          <fieldset className={styles.gaps}>
            <legend>Gap between prints</legend>
            <span className={styles.caption} aria-hidden="true">
              Gap<span> in cm</span>
            </span>
            {GAPS.map((option) => (
              <label key={option}>
                <input type="radio" name="gap" checked={gap === option} onChange={() => changeGap(option)} />
                {formatCm(option)}
                <span className="visually-hidden"> cm</span>
              </label>
            ))}
          </fieldset>
        </div>

        {children(state)}
      </div>

      <p className="visually-hidden" role="status">
        {announcement}
      </p>
    </section>
  );
}
