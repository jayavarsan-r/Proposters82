import { Link } from 'react-router';
import type { Product } from '~/domain/catalogue';
import { formatRupees } from '~/domain/money';
import { priceWall, type ShopRules } from '~/domain/pricing';
import { formatSizeCm } from '~/domain/units';
import { layoutWall, slotSizes, type WallTemplate } from '~/domain/walls';
import { WallPicture } from './wall-picture';
import styles from './wall-row.module.css';

interface WallRowProps {
  wall: WallTemplate;
  prints: readonly Product[];
  rules: ShopRules;
}

/** A ready wall as one search result. */
export function WallRow({ wall, prints, rules }: WallRowProps) {
  const { size } = layoutWall(wall.rows, wall.defaultGap);
  return (
    <Link to={`/wall/${wall.slug}`} className={styles.row}>
      <WallPicture layout={layoutWall(wall.rows, wall.defaultGap)} prints={prints} />
      <span>
        <strong>
          {wall.name} {wall.pack ? 'pack' : 'wall'}
        </strong>
        <span>
          {formatSizeCm(size)}, {formatRupees(priceWall(wall, slotSizes(wall), rules, prints).total)}
        </span>
        <span className={styles.open}>Open it</span>
      </span>
    </Link>
  );
}
