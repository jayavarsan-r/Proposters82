import { useState, type CSSProperties, type ReactNode } from 'react';
import type { Product } from '~/domain/catalogue';
import { checkFit } from '~/domain/fit';
import { formatRupees } from '~/domain/money';
import { POSTER_LABEL, type PosterSize } from '~/domain/sizes';
import { formatCm, mm } from '~/domain/units';
import { GAPS, layoutWall, type Gap, type WallTemplate } from '~/domain/walls';
import { PAINTS, setPaint, usePaint } from '~/lib/paint';
import type { WallState } from '~/lib/wall-link';
import styles from './wall-editor.module.css';

/** The piece of room on show. Everything inside it is drawn to this one scale. */
const VIEW = { width: mm(1000), height: mm(920) };
const TOP_OF_PRINTS = mm(45);
const DESK = { width: mm(900), top: mm(860) };

const acrossView = (value: number) => `${(value / VIEW.width) * 100}%`;
const downView = (value: number) => `${(value / VIEW.height) * 100}%`;

/** Which print people mean, in words. Three in a row have names, any other wall has numbers. */
function positionName(wall: WallTemplate, slot: number): string {
  const [row, ...more] = wall.rows;
  if (row?.length === 3 && more.length === 0) return ['left', 'centre', 'right'][slot]!;
  return `number ${slot + 1}`;
}

interface WallEditorProps {
  wall: WallTemplate;
  prices: Record<PosterSize, number>;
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
  const fit = checkFit(layout.size, { width: DESK.width });
  const bySlug = new Map(products.map((product) => [product.slug, product]));
  const design = (slot: number) => bySlug.get(designs[slot] ?? '');
  const selectedSize = layout.prints[selected]?.size ?? 'a4';
  const choices = products.filter(
    ({ slug, sizes }) => !designs.includes(slug) && sizes.includes(selectedSize),
  );
  const setLeft = (VIEW.width - layout.size.width) / 2;

  function change(part: Partial<WallState>) {
    const next = { ...state, ...part };
    setState(next);
    onChange?.(next);
  }

  function swapIn(product: Product) {
    change({ designs: designs.map((slug, slot) => (slot === selected ? product.slug : slug)) });
    setAnnouncement(`${product.title} is now the ${positionName(wall, selected)} print.`);
  }

  function changeGap(next: Gap) {
    change({ gap: next });
    const { width } = layoutWall(wall.rows, next).size;
    setAnnouncement(`The wall is now ${formatCm(width)} cm wide.`);
  }

  // The number gets wider as the wall does: 75% type at the smallest gap, 125% at the largest.
  const narrowest = layoutWall(wall.rows, GAPS[0]).size.width;
  const widest = layoutWall(wall.rows, GAPS[GAPS.length - 1]!).size.width;
  const stretch = 75 + ((layout.size.width - narrowest) / (widest - narrowest)) * 50;

  return (
    <section className={styles.hero} aria-labelledby="wall-title">
      <div className={styles.intro}>
        <h1 id="wall-title">{heading}</h1>
        <p className={styles.lead}>{lead}</p>
      </div>

      <div className={styles.room}>
        <div className={styles.scene} style={{ aspectRatio: `${VIEW.width} / ${VIEW.height}` }}>
          <Furniture />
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
                style={
                  {
                    '--slot': slot,
                    left: acrossView(setLeft + print.x),
                    top: downView(TOP_OF_PRINTS + print.y),
                    width: acrossView(print.width),
                    height: downView(print.height),
                  } as CSSProperties
                }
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
              top: downView(TOP_OF_PRINTS + layout.size.height + mm(66)),
            }}
          >
            <p className={styles.measure} style={{ fontStretch: `${stretch}%` }}>
              {formatCm(layout.size.width)} cm
            </p>
          </div>
          {fit.fits && (
            <p className={styles.fit} style={{ top: downView(mm(606)) }}>
              Fits, {formatCm(fit.freeEachSide)} cm free each side
            </p>
          )}
        </div>
      </div>

      <div className={styles.panel}>
        <div className={styles.tray}>
          <h2 id="tray-title" className={styles.label}>
            Swap {design(selected)?.title}, {POSTER_LABEL[selectedSize]}, for
          </h2>
          <ul aria-labelledby="tray-title">
            {choices.map((product) => (
              <li key={product.slug}>
                <button type="button" onClick={() => swapIn(product)} aria-label={product.title} title={product.title}>
                  <img src={product.image} alt="" />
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

/** A desk 90 cm wide with everyday things on it, in millimetres. */
function Furniture() {
  const top = DESK.top / 100;
  return (
    <svg className={styles.furniture} viewBox={`0 0 ${VIEW.width / 100} ${VIEW.height / 100}`} aria-hidden="true">
      <g fill="var(--shade)">
        <path d={`M340 ${top - 12}v-176q0-12 12-12h276q12 0 12 12v176z`} />
        <path d={`M296 ${top - 12}h388v5q0 7-7 7H303q-7 0-7-7z`} />
        <path d={`M100 ${top}v-24h150v24zM112 ${top - 24}v-20h128v20zM96 ${top - 44}v-26h140v26z`} />
        <path d={`M804 ${top}l-10-86h92l-10 86z`} />
        <path d={`M838 ${top - 86}C780 ${top - 120} 776 ${top - 190} 790 ${top - 214}C826 ${top - 196} 842 ${top - 150} 840 ${top - 92}C842 ${top - 160} 862 ${top - 220} 900 ${top - 232}C908 ${top - 180} 890 ${top - 116} 846 ${top - 86}z`} />
      </g>
      <g fill="var(--ink)">
        <rect x="50" y={top} width="900" height="22" />
        <rect x="80" y={top + 22} width="20" height="60" />
        <rect x="900" y={top + 22} width="20" height="60" />
      </g>
    </svg>
  );
}
