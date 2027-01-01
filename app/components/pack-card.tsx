import { useState } from 'react';
import { Link } from 'react-router';
import type { Product } from '~/domain/catalogue';
import { formatRupees } from '~/domain/money';
import type { ShopRules } from '~/domain/pricing';
import { POSTER_LABEL, type PosterSize } from '~/domain/sizes';
import { formatSizeCm } from '~/domain/units';
import { countSizes, layoutWall, slotSizes, type WallTemplate } from '~/domain/walls';
import { useBag } from '~/lib/bag';
import { useCount } from '~/lib/count';
import { packChoices, packWall, printsOf, toBagItem } from '~/lib/packs';
import type { Room } from '~/lib/rooms';
import { wallLink } from '~/lib/wall-link';
import { CheckIcon } from './icons';
import styles from './pack-card.module.css';
import { PosterFan } from './poster-fan';
import { WallPicture } from './wall-picture';
import { WallScene } from './wall-scene';

interface PackCardProps {
  pack: WallTemplate;
  products: readonly Product[];
  rules: ShopRules;
  /** Shows it on the wall of this room, instead of alone. */
  room?: Room;
  /** For the top of a page. */
  eager?: boolean;
}

/** A combo pack: pick its size, put it in the bag with one tap, or change it in the studio. */
export function PackCard({ pack, products, rules, room, eager = false }: PackCardProps) {
  const [size, setSize] = useState<PosterSize | null>(null);
  const [added, setAdded] = useState(false);
  const add = useBag((bag) => bag.add);
  const count = useCount();
  const prints = printsOf(pack, products);
  const choices = packChoices(pack, prints, rules);
  const { price } = choices.find((choice) => choice.size === size) ?? choices[0]!;
  const made = slotSizes(pack);
  const onePicture = prints.every(({ sheet }) => sheet);
  const enlarged = prints.some((product, slot) => product.enlarged?.includes(size ?? made[slot]!));
  const alike = made.every((other) => other === made[0]);

  return (
    <article className={styles.card} aria-labelledby={`pack-${pack.slug}`}>
      <Link to={wallLink(pack, packWall(pack, size))} className={styles.picture} data-room={room ? '' : undefined} tabIndex={-1} aria-hidden="true">
        {room ? (
          <WallScene wall={pack} prints={prints} room={room} close eager={eager} />
        ) : onePicture ? (
          <WallPicture layout={layoutWall(pack.rows, pack.defaultGap)} prints={prints} />
        ) : (
          <PosterFan products={prints} eager={eager} />
        )}
        {price.saving > 0 && <span className={styles.saving}>Save {formatRupees(price.saving)}</span>}
      </Link>
      <div className={styles.about}>
        <h3 id={`pack-${pack.slug}`}>{pack.name}</h3>
        <p className={styles.price}>
          {formatRupees(price.total)}
          {price.saving > 0 && <span className="visually-hidden">, you save {formatRupees(price.saving)}</span>}
        </p>
        <p className={styles.facts}>
          {onePicture ? `One picture on ${countSizes(made)}, ${formatSizeCm(layoutWall(pack.rows, pack.defaultGap).size)}` : size ? `${made.length} × ${POSTER_LABEL[size]}` : countSizes(made)}
        </p>
      </div>
      {choices.length > 1 && (
        <fieldset className={styles.sizes}>
          <legend className="visually-hidden">Size of {pack.name}</legend>
          {choices.map((choice) => (
            <label key={choice.size}>
              <input
                type="radio"
                name={`size-${pack.slug}`}
                checked={choice.size === size}
                onChange={() => {
                  setSize(choice.size);
                  setAdded(false);
                }}
              />
              {choice.size ? `All ${POSTER_LABEL[choice.size]}` : alike ? POSTER_LABEL[made[0]!] : 'Mixed'}
            </label>
          ))}
        </fieldset>
      )}
      <div className={styles.actions}>
        {added ? (
          <Link to="/cart" className={styles.add} data-added="">
            <CheckIcon />
            Go to bag
          </Link>
        ) : (
          <button
            type="button"
            className={styles.add}
            onClick={() => {
              add(toBagItem(pack, packWall(pack, size)));
              count('wallAdded', pack.slug, true);
              setAdded(true);
            }}
          >
            Add to bag<span className="visually-hidden">: {pack.name}</span>
          </button>
        )}
        <Link to={wallLink(pack, packWall(pack, size))} className={styles.change}>
          {onePicture ? 'See it big' : 'Change it'}<span className="visually-hidden">: {pack.name}</span>
        </Link>
      </div>
      <p role="status" className={added ? 'visually-hidden' : styles.note}>
        {added ? `${pack.name} is in your bag.` : enlarged ? 'Bigger than the original design, so a little softer up close.' : ''}
      </p>
    </article>
  );
}
