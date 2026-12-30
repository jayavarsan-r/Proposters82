import { NavLink } from 'react-router';
import { countBag, useBag } from '~/lib/bag';
import styles from './bottom-bar.module.css';
import { BagIcon, PackIcon, ShopIcon, WallIcon } from './icons';

const TABS = [
  { to: '/shop', label: 'Shop', Icon: ShopIcon },
  { to: '/packs', label: 'Packs', Icon: PackIcon },
  { to: '/wall', label: 'Walls', Icon: WallIcon },
  { to: '/cart', label: 'Bag', Icon: BagIcon },
];

export function BottomBar() {
  const count = useBag(({ items }) => countBag(items));
  return (
    <nav aria-label="Shop sections" className={styles.bar}>
      {TABS.map(({ to, label, Icon }) => (
        <NavLink key={to} to={to}>
          <Icon />
          {label}
          {to === '/cart' && count > 0 && <span className={styles.count}>{count}</span>}
        </NavLink>
      ))}
    </nav>
  );
}
