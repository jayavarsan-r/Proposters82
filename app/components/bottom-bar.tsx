import { NavLink } from 'react-router';
import styles from './bottom-bar.module.css';
import { BagIcon, PhotoIcon, ShopIcon, WallIcon } from './icons';

const TABS = [
  { to: '/shop', label: 'Shop', Icon: ShopIcon },
  { to: '/wall', label: 'Walls', Icon: WallIcon },
  { to: '/customize', label: 'Photos', Icon: PhotoIcon },
  { to: '/cart', label: 'Bag', Icon: BagIcon },
];

export function BottomBar() {
  return (
    <nav aria-label="Shop sections" className={styles.bar}>
      {TABS.map(({ to, label, Icon }) => (
        <NavLink key={to} to={to}>
          <Icon />
          {label}
        </NavLink>
      ))}
    </nav>
  );
}
