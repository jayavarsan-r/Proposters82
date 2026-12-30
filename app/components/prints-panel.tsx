import { useState, type CSSProperties } from 'react';
import type { Product } from '~/domain/catalogue';
import { formatRupees } from '~/domain/money';
import type { ShopRules } from '~/domain/pricing';
import { FINISHED, POSTER_LABEL, type PosterSize } from '~/domain/sizes';
import { formatSizeCm } from '~/domain/units';
import { ArrowIcon } from './icons';
import styles from './wall-editor.module.css';

const SIZES: readonly PosterSize[] = ['a3', 'a4', 'a6'];
const MOVES = [
  { name: 'Left', turn: '-90deg', dx: -1, dy: 0 },
  { name: 'Up', turn: '0deg', dx: 0, dy: -1 },
  { name: 'Down', turn: '180deg', dx: 0, dy: 1 },
  { name: 'Right', turn: '90deg', dx: 1, dy: 0 },
] as const;

interface PrintsPanelProps {
  products: readonly Product[];
  rules: ShopRules;
  designs: readonly string[];
  sizes: readonly PosterSize[];
  /** -1 when no print is chosen. Then a free wall offers new ones. */
  selected: number;
  free: boolean;
  themes: readonly { slug: string; name: string; filled: string[] }[];
  onArrange: () => void;
  onSwap: (product: Product) => void;
  onAdd: (product: Product, size: PosterSize) => void;
  onCopy: () => void;
  onRemove: () => void;
  onResize: (size: PosterSize) => void;
  onNudge: (dx: number, dy: number) => void;
  onDone: () => void;
  onFill: (theme: string, filled: string[]) => void;
}

/** The chosen print and what can hang in its place, or new prints for a free wall. */
export function PrintsPanel(props: PrintsPanelProps) {
  const { products, rules, designs, sizes, selected, free, themes, onArrange, onSwap, onAdd, onDone, onFill } = props;
  const [newSize, setNewSize] = useState<PosterSize>('a4');
  const chosen = products.find(({ slug }) => slug === designs[selected]);
  const size = chosen ? sizes[selected]! : newSize;
  const choices = products.filter((product) => !designs.includes(product.slug) && product.sizes.includes(size));
  const a6 = sizes.filter((other) => other === 'a6').length;
  const fewA6 = a6 > 0 && a6 < rules.minimumPieces.a6;

  return (
    <>
      {chosen ? (
        <div className={styles.chosen}>
          <div>
            <h2>{chosen.title}</h2>
            <p>
              {POSTER_LABEL[size]}, {formatSizeCm(FINISHED[size])}, {formatRupees(rules.poster[size])}
            </p>
          </div>
          {free ? (
            <PrintActions key={selected} {...props} chosen={chosen} size={size} />
          ) : (
            <button type="button" className={styles.action} onClick={onArrange}>
              Arrange freely
            </button>
          )}
        </div>
      ) : (
        <div className={styles.chosen}>
          <div>
            <h2>Add a poster</h2>
            <p>It goes into the first free space.</p>
          </div>
          <SizeChoice sizes={SIZES} size={newSize} onChange={setNewSize} />
        </div>
      )}

      {fewA6 && (
        <p className={styles.hint}>
          A6 needs at least {rules.minimumPieces.a6} in the bag. This wall has {a6}.
        </p>
      )}

      {themes.length > 0 && !(free && chosen) && (
        <div className={styles.fill}>
          <h2 id="fill-title" className={styles.label}>
            Fill the wall with
          </h2>
          <ul aria-labelledby="fill-title" className={styles.chips}>
            {themes.map(({ slug, name, filled }) => (
              <li key={slug}>
                <button type="button" onClick={() => onFill(name, filled)}>
                  {name}
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className={styles.tray}>
        <div className={styles.trayTop}>
          <h2 id="tray-title" className={styles.label}>
            {chosen ? 'Swap it for' : `${POSTER_LABEL[size]} posters, ${formatRupees(rules.poster[size])} each`}
          </h2>
          {free && chosen && (
            <button type="button" className="text-link" onClick={onDone}>
              Add another poster
            </button>
          )}
        </div>
        <ul aria-labelledby="tray-title">
          {choices.map((product) => (
            <li key={product.slug}>
              <button type="button" onClick={() => (chosen ? onSwap(product) : onAdd(product, size))} aria-label={product.title} title={product.title}>
                <img src={product.imageSmall} alt="" loading="lazy" width="210" height="297" />
              </button>
            </li>
          ))}
        </ul>
      </div>
    </>
  );
}

function PrintActions({
  chosen,
  size,
  onCopy,
  onRemove,
  onResize,
  onNudge,
}: PrintsPanelProps & { chosen: Product; size: PosterSize }) {
  const [moving, setMoving] = useState(false);
  return (
    <>
      <div className={styles.actions}>
        {chosen.sizes.length > 1 && <SizeChoice sizes={chosen.sizes} size={size} onChange={onResize} />}
        <button type="button" className={styles.action} aria-expanded={moving} onClick={() => setMoving(!moving)}>
          Move
        </button>
        <button type="button" className={styles.action} onClick={onCopy}>
          Copy
        </button>
        <button type="button" className={styles.action} onClick={onRemove}>
          Remove
        </button>
      </div>
      {moving && (
        <div className={styles.moves} role="group" aria-label="Move 5 mm">
          {MOVES.map(({ name, turn, dx, dy }) => (
            <button key={name} type="button" className={styles.action} aria-label={`${name} 5 mm`} onClick={() => onNudge(dx, dy)} style={{ '--turn': turn } as CSSProperties}>
              <ArrowIcon />
            </button>
          ))}
          <p>5 mm a tap</p>
        </div>
      )}
    </>
  );
}

function SizeChoice({ sizes, size, onChange }: { sizes: readonly PosterSize[]; size: PosterSize; onChange: (size: PosterSize) => void }) {
  return (
    <fieldset className={styles.segments}>
      <legend className="visually-hidden">Size</legend>
      {sizes.map((option) => (
        <label key={option}>
          <input type="radio" name="print-size" checked={option === size} onChange={() => onChange(option)} />
          {POSTER_LABEL[option]}
        </label>
      ))}
    </fieldset>
  );
}
