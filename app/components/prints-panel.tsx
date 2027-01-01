import { useState, type CSSProperties } from 'react';
import type { Product } from '~/domain/catalogue';
import { formatRupees } from '~/domain/money';
import { posterPrice, type ShopRules } from '~/domain/pricing';
import { FINISHED, POSTER_LABEL, POSTER_SIZES, type PosterSize } from '~/domain/sizes';
import { formatSizeCm } from '~/domain/units';
import { findDesign } from '~/lib/own-photos';
import { useOneStop } from '~/lib/use-one-stop';
import { ArrowIcon, PhotoIcon, PlusIcon } from './icons';
import styles from './wall-editor.module.css';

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
  /** -1 when no print is chosen. Then the tray adds new ones. */
  selected: number;
  /** `filled` is null when the theme has too few designs for this wall. */
  themes: readonly { slug: string; name: string; filled: string[] | null }[];
  onSwap: (product: Product) => void;
  onAdd: (product: Product, size: PosterSize) => void;
  onCopy: () => void;
  onRemove: () => void;
  onResize: (size: PosterSize) => void;
  onResizeAll: (size: PosterSize) => void;
  onNudge: (dx: number, dy: number) => void;
  onDone: () => void;
  onFill: (theme: string, filled: string[]) => void;
  /** Opens the customer's photos, for this size. */
  onOwnPhoto?: ((size: PosterSize) => void) | undefined;
}

/** A phone gets slow with a thousand of them in one row. */
const AT_ONCE = 120;

/** The chosen print and what can hang in its place, or new prints to add. */
export function PrintsPanel(props: PrintsPanelProps) {
  const { products, rules, designs, sizes, selected, themes, onSwap, onAdd, onResizeAll, onDone, onFill, onOwnPhoto } = props;
  const [newSize, setNewSize] = useState<PosterSize>('a4');
  const [theme, setTheme] = useState<string | null>(null);
  const [most, setMost] = useState(AT_ONCE);
  const chosen = findDesign(designs[selected], products);
  // One sheet of a big picture is not in the list, and can only be moved or taken off
  const known = selected >= 0;
  const size = known ? sizes[selected]! : newSize;
  const open = themes.find(({ slug }) => slug === theme);
  const all = products.filter(
    (product) =>
      !designs.includes(product.slug) && product.sizes.includes(size) && (!open || product.collections.includes(open.slug)),
  );
  const choices = all.slice(0, most);
  const a6 = sizes.filter((other) => other === 'a6').length;
  const fewA6 = a6 > 0 && a6 < rules.minimumPieces.a6;
  const allSame = sizes.length > 0 && sizes.every((other) => other === sizes[0]) ? sizes[0]! : null;

  const stopAt = useOneStop(choices.length);
  return (
    <>
      {known ? (
        <div className={styles.chosen}>
          <div>
            <h2>{chosen?.title ?? 'One sheet of a bigger picture'}</h2>
            <p>
              {POSTER_LABEL[size]}, {formatSizeCm(FINISHED[size])}, {formatRupees(posterPrice(size, rules, chosen))}
              {chosen?.enlarged?.includes(size) && (chosen.own ? '. A little soft up close.' : '. Enlarged, a little softer up close.')}
              {chosen?.own === 'missing' && '. This photo is not on this phone. Pick another.'}
            </p>
          </div>
          <PrintActions key={selected} {...props} chosen={chosen} size={size} />
        </div>
      ) : (
        <div className={styles.chosen}>
          <div>
            <h2>Add posters</h2>
            <p>Tap one. The wall makes room for it by itself.</p>
          </div>
          <SizeChoice name="new-size" legend="Size of the new poster" size={newSize} onChange={setNewSize} />
        </div>
      )}

      <div className={styles.tray}>
        <div className={styles.trayTop}>
          <h2 id="tray-title" className={styles.label}>
            {known ? 'Swap it for' : `${POSTER_LABEL[size]} posters, ${formatRupees(rules.poster[size])} each`}
          </h2>
          {known && (
            <button type="button" className="text-link" onClick={onDone}>
              Add another poster
            </button>
          )}
        </div>
        <div role="group" aria-label="Show one theme" className={styles.chips}>
          {[{ slug: null, name: 'All' }, ...themes].map(({ slug, name }) => (
            <button key={name} type="button" aria-pressed={theme === slug} onClick={() => setTheme(slug)}>
              {name}
            </button>
          ))}
        </div>
        {open?.filled && (
          <button type="button" className={`${styles.action} ${styles.fill}`} onClick={() => onFill(open.name, open.filled!)}>
            Fill the whole wall with {open.name}
          </button>
        )}
        <p id="tray-keys" className={styles.keys}>Arrow keys go from poster to poster. Tab leaves the list.</p>
        <ul aria-labelledby="tray-title" aria-describedby="tray-keys">
          {onOwnPhoto && (
            <li>
              <button type="button" className={styles.ownPhoto} onClick={() => onOwnPhoto(size)}>
                <PhotoIcon />
                {chosen?.own === 'here' ? 'Change crop' : 'Use my photo'}
              </button>
            </li>
          )}
          {choices.map((product, at) => (
            <li key={product.slug}>
              <button type="button" {...stopAt(at)} onClick={() => (known ? onSwap(product) : onAdd(product, size))} aria-label={product.title} title={product.title}>
                <img src={product.imageSmall} alt="" loading="lazy" width="210" height="297" />
                {/* Only when it is not the price in the title above */}
                {product.prices?.[size] && <span className={styles.ownPrice}>{formatRupees(product.prices[size])}</span>}
              </button>
            </li>
          ))}
          {all.length > most && (
            <li>
              <button type="button" className={styles.ownPhoto} onClick={() => setMost(most + AT_ONCE)}>
                <PlusIcon />
                More posters
              </button>
            </li>
          )}
        </ul>
        {choices.length === 0 && <p className={styles.hint}>No more designs here in {POSTER_LABEL[size]}. Try another theme or size.</p>}
      </div>

      {!known && sizes.length > 1 && (
        <div className={styles.whole}>
          <p className={styles.label}>All {sizes.length} posters in one size</p>
          <SizeChoice name="all-sizes" legend="Size of every poster" size={allSame} onChange={onResizeAll} />
        </div>
      )}
      {fewA6 && (
        <p className={styles.hint}>
          A6 needs at least {rules.minimumPieces.a6} in the bag. This wall has {a6}.
        </p>
      )}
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
}: PrintsPanelProps & { chosen: Product | undefined; size: PosterSize }) {
  const [moving, setMoving] = useState(false);
  return (
    <>
      <div className={styles.actions}>
        {chosen && chosen.sizes.length > 1 && (
          <SizeChoice name="print-size" legend="Size" sizes={chosen.sizes} size={size} onChange={onResize} />
        )}
        <button type="button" className={styles.action} onClick={onRemove}>
          Remove
        </button>
        {chosen && (
          <button type="button" className={styles.action} onClick={onCopy}>
            Copy
          </button>
        )}
        <button type="button" className={styles.action} aria-expanded={moving} onClick={() => setMoving(!moving)}>
          Move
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

interface SizeChoiceProps {
  name: string;
  legend: string;
  sizes?: readonly PosterSize[];
  size: PosterSize | null;
  onChange: (size: PosterSize) => void;
}

function SizeChoice({ name, legend, sizes = POSTER_SIZES, size, onChange }: SizeChoiceProps) {
  return (
    <fieldset className={styles.segments}>
      <legend className="visually-hidden">{legend}</legend>
      {sizes.map((option) => (
        <label key={option}>
          <input type="radio" name={name} checked={option === size} onChange={() => onChange(option)} />
          {POSTER_LABEL[option]}
        </label>
      ))}
    </fieldset>
  );
}
