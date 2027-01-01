import { Link } from 'react-router';
import type { Product } from '~/domain/catalogue';
import { formatRupees } from '~/domain/money';
import { priceWall, type ShopRules } from '~/domain/pricing';
import { formatSizeCm } from '~/domain/units';
import { countSizes, layoutWall, slotSizes, type WallTemplate } from '~/domain/walls';
import { printsOf } from '~/lib/packs';
import { WALL_ROOMS } from '~/lib/rooms';
import { NextIcon } from './icons';
import styles from './wall-cards.module.css';
import { WallScene } from './wall-scene';

interface WallCardsProps {
  walls: readonly WallTemplate[];
  products: readonly Product[];
  rules: ShopRules;
}

/** The study desk has a low wall, so it is only for small sets. These two hold every ready wall. */
const ROOMS = [WALL_ROOMS[0], WALL_ROOMS[1]] as const;

/** Biggest first: they show best what a wall can be. */
export const biggestFirst = (walls: readonly WallTemplate[]) =>
  walls.toSorted((a, b) => slotSizes(b).length - slotSizes(a).length);

/** Ready walls in a room, with what they cost. */
export function WallCards({ walls, products, rules }: WallCardsProps) {
  return (
    <ul className={styles.cards}>
      {walls.map((wall, index) => (
        <li key={wall.slug}>
          <Link to={`/wall/${wall.slug}`}>
            <span className={styles.picture}>
              <WallScene wall={wall} prints={printsOf(wall, products)} room={ROOMS[index % ROOMS.length]!} eager={index < 1} />
              <span className={styles.go}>
                <NextIcon />
              </span>
            </span>
            <span className={styles.about}>
              <span className={styles.name}>{wall.name}</span>
              <span className={styles.price}>{formatRupees(priceWall(wall, slotSizes(wall), rules, printsOf(wall, products)).total)}</span>
              <span className={styles.facts}>
                {countSizes(slotSizes(wall))}, {formatSizeCm(layoutWall(wall.rows, wall.defaultGap).size)}
              </span>
              <span className={styles.facts}>Code {wall.code}</span>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
