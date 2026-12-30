import { Link } from 'react-router';
import type { Product } from '~/domain/catalogue';
import { formatRupees } from '~/domain/money';
import { priceWall, type ShopRules } from '~/domain/pricing';
import { formatSizeCm } from '~/domain/units';
import { layoutWall, slotSizes, type WallTemplate } from '~/domain/walls';
import styles from './wall-cards.module.css';
import { WallScene } from './wall-scene';

interface WallCardsProps {
  walls: readonly WallTemplate[];
  products: readonly Product[];
  rules: ShopRules;
}

/** Biggest first: they show best what a wall can be. */
export const biggestFirst = (walls: readonly WallTemplate[]) =>
  walls.toSorted((a, b) => slotSizes(b).length - slotSizes(a).length);

/** Ready walls in a room, all to one scale, with what they cost. On a phone they scroll sideways. */
export function WallCards({ walls, products, rules }: WallCardsProps) {
  return (
    <ul className={styles.cards}>
      {walls.map((wall) => (
        <li key={wall.slug}>
          <Link to={`/wall/${wall.slug}`}>
            <WallScene
              wall={wall}
              prints={wall.defaultDesigns.flatMap((slug) => products.find((product) => product.slug === slug) ?? [])}
            />
            <span className={styles.about}>
              <span className={styles.name}>{wall.name}</span>
              <span className={styles.price}>{formatRupees(priceWall(wall, slotSizes(wall), rules).total)}</span>
              <span className={styles.facts}>
                {slotSizes(wall).length} posters, {formatSizeCm(layoutWall(wall.rows, wall.defaultGap).size)}
              </span>
              <span className={styles.facts}>Code {wall.code}</span>
              <span className={styles.open}>Choose this wall</span>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
