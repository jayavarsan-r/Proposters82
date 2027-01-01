import { Link, useLocation } from 'react-router';
import { countBag, useBag } from '~/lib/bag';
import styles from './bottom-bar.module.css';
import { BagIcon, PackIcon, SearchIcon, ShopIcon, WallIcon } from './icons';

const TABS = [
  { to: '/shop', label: 'Shop', Icon: ShopIcon, pages: /^\/(shop|collections|product|posters)(\/|$)/ },
  { to: '/packs', label: 'Sets', Icon: PackIcon, pages: /^\/(packs|splits|sets)(\/|$)/ },
  // In the middle, where both thumbs reach it. It opens the shop with the keyboard up
  { to: '/shop', label: 'Search', Icon: SearchIcon, state: { focusSearch: true } },
  { to: '/wall', label: 'Walls', Icon: WallIcon, pages: /^\/wall(\/|$)/ },
  { to: '/cart', label: 'Bag', Icon: BagIcon, pages: /^\/cart(\/|$)/ },
];

export function BottomBar() {
  const count = useBag(({ items }) => countBag(items));
  const { pathname } = useLocation();
  return (
    <nav aria-label="Shop sections" className={styles.bar}>
      {TABS.map(({ to, label, Icon, state, pages }) => (
        <Link key={label} to={to} state={state} aria-current={pages?.test(pathname) ? 'page' : undefined}>
          <Icon />
          {label}
          {label === 'Bag' && count > 0 && <span className={styles.count}>{count}</span>}
        </Link>
      ))}
    </nav>
  );
}
