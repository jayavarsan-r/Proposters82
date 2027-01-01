import { useEffect, useRef, useState, type FocusEvent, type KeyboardEvent, type PointerEvent } from 'react';
import { Link, NavLink, useLocation } from 'react-router';
import { formatRupees } from '~/domain/money';
import type { SetsLink } from '~/data/menu';
import type { ShopRules } from '~/domain/pricing';
import { POSTER_LABEL, POSTER_SIZES } from '~/domain/sizes';
import { countBag, useBag } from '~/lib/bag';
import { WALL_ROOMS } from '~/lib/rooms';
import { BrandMark } from './brand-mark';
import { BagIcon, CloseIcon, DownIcon, MenuIcon, NextIcon, SearchIcon } from './icons';
import { SearchField } from './search-field';
import styles from './site-header.module.css';

export interface ShopMenu {
  /** All posters in the shop. */
  total: number;
  prices: ShopRules['poster'];
  /** How many there are. The list has the biggest. */
  allCollections: number;
  /** Combo packs, split posters and wall collections. */
  sets: readonly SetsLink[];
  collections: readonly { slug: string; name: string; count: number; image: string }[];
}

interface SiteHeaderProps {
  demo: boolean;
  /** Null when the shop's data could not be read. The pages can still be reached. */
  menu: ShopMenu | null;
}

const PAGES = [
  { to: '/wall', label: 'Build a wall', short: 'Walls' },
  { to: '/customize', label: 'Your photos', short: 'Photos' },
];
/** At the end of the phone's menu. The footer has them too. */
const MORE_PAGES = [
  { to: '/guides', label: 'Guides and tools' },
  { to: '/about', label: 'About us' },
  { to: '/shipping', label: 'Delivery' },
  { to: '/contact', label: 'Contact' },
];
/** The two names that open a menu with pictures, and the pages each of them stands for. */
const DROPS = {
  posters: { label: 'Posters', to: '/shop', pages: /^\/(shop|collections|product|posters)(\/|$)/ },
  sets: { label: 'Packs & sets', to: '/packs', pages: /^\/(packs|splits|sets)(\/|$)/ },
} as const;
type Drop = keyof typeof DROPS;

/** Floats over the page. "Posters" and "Packs & sets" open menus with pictures. On a phone everything is behind one button. */
export function SiteHeader({ demo, menu }: SiteHeaderProps) {
  const count = useBag(({ items }) => countBag(items));
  const { key, pathname } = useLocation();
  // Which menu, and the page it was opened on. On another page it is closed again
  const [openOn, setOpenOn] = useState<{ drop: Drop; key: string } | null>(null);
  const open = openOn?.key === key ? openOn.drop : null;
  const header = useRef<HTMLElement>(null);
  const openers = { posters: useRef<HTMLButtonElement>(null), sets: useRef<HTMLButtonElement>(null) };
  const sheet = useRef<HTMLDialogElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  /** A mouse that only passes by opens and closes nothing. */
  function soon(drop: Drop | null, wait: number) {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setOpenOn(drop && { drop, key }), wait);
  }
  function now(drop: Drop | null) {
    clearTimeout(timer.current);
    setOpenOn(drop && { drop, key });
  }

  useEffect(() => () => clearTimeout(timer.current), []);
  // A link in the phone's menu leads to another page, so the menu goes
  useEffect(() => sheet.current?.close(), [key]);
  useEffect(() => {
    if (!open) return;
    const onOutside = (event: globalThis.PointerEvent) => {
      if (!header.current!.contains(event.target as Node)) setOpenOn(null);
    };
    document.addEventListener('pointerdown', onOutside);
    return () => document.removeEventListener('pointerdown', onOutside);
  }, [open]);

  function onKeyDown(event: KeyboardEvent) {
    if (event.key !== 'Escape' || !open) return;
    now(null);
    openers[open].current?.focus();
  }
  function onBlur(event: FocusEvent) {
    if (open && event.relatedTarget && !header.current!.contains(event.relatedTarget)) now(null);
  }

  /** The light patch behind the names glides to the one under the mouse. */
  function onNavOver(event: PointerEvent<HTMLElement>) {
    const item = (event.target as Element).closest<HTMLElement>('a, button');
    if (!item || event.pointerType !== 'mouse') return;
    const { style } = event.currentTarget;
    style.setProperty('--left', `${item.offsetLeft}px`);
    style.setProperty('--width', `${item.offsetWidth}px`);
    if (!menu) return;
    const drop = item.dataset.drop as Drop | undefined;
    // From one menu to the other at once, and slower when none is open yet
    soon(drop ?? null, drop ? (open ? 0 : 90) : 160);
  }

  return (
    // The header only listens to what its own links and buttons report, it is no control itself
    // eslint-disable-next-line jsx-a11y/no-static-element-interactions
    <header
      ref={header}
      className={styles.header}
      onKeyDown={onKeyDown}
      onBlur={onBlur}
      onPointerLeave={(event) => event.pointerType === 'mouse' && soon(null, 260)}
      // Before the names below hear of it, so a mouse that comes back keeps the menu open
      onPointerOverCapture={() => clearTimeout(timer.current)}
    >
      <div className={styles.bar}>
        <div className={styles.brand}>
          <Link to="/" className={styles.wordmark}>
            <BrandMark className={styles.mark} />
            Pro Posters
          </Link>
          {demo && <span className={styles.demo}>Demo</span>}
        </div>

        <nav aria-label="Main" className={styles.nav} onPointerOver={onNavOver}>
          {(Object.keys(DROPS) as Drop[]).map((drop) => {
            const { label, to, pages } = DROPS[drop];
            if (!menu) return <NavLink key={drop} to={to}>{label}</NavLink>;
            return (
              <button
                key={drop}
                ref={openers[drop]}
                type="button"
                data-drop={drop}
                aria-expanded={open === drop}
                aria-controls={`${drop}-menu`}
                data-here={pages.test(pathname) || undefined}
                // The mouse has opened it already, so its click does not close it again
                onClick={(event) => now(open === drop && (event.nativeEvent as globalThis.PointerEvent).pointerType !== 'mouse' ? null : drop)}
              >
                {label}
                <DownIcon />
              </button>
            );
          })}
          {PAGES.map(({ to, label, short }) => (
            <NavLink key={to} to={to}>
              {/* Only a wide screen has room for the long names */}
              <span className={short && styles.long}>{label}</span>
              {short && <span className={styles.short}>{short}</span>}
            </NavLink>
          ))}
        </nav>

        <div className={styles.tools}>
          {/* A wide screen has room for the field itself */}
          <div className={styles.searchField}><SearchField id="header-q" /></div>
          <Link to="/shop" state={{ focusSearch: true }} aria-label="Search posters" className={styles.search}>
            <SearchIcon />
          </Link>
          <Link to="/cart" className={styles.bag}>
            <BagIcon />
            <span className={styles.bagWord}>Bag </span>
            {/* A new number is a new element, so it jumps */}
            <span key={count} className={count > 0 ? styles.count : undefined}>
              {count}
            </span>
          </Link>
          {menu && (
            <button type="button" className={styles.menuButton} aria-label="Menu" aria-haspopup="dialog" onClick={() => sheet.current!.showModal()}>
              <MenuIcon />
            </button>
          )}
        </div>
      </div>

      {menu && (
        <div id="posters-menu" className={styles.drop} data-open={open === 'posters' || undefined} inert={open !== 'posters'}>
          <div className={styles.dropBox}>
            <div className={styles.dropSide}>
              <Link to="/shop" className={styles.all}>
                <strong>All {menu.total}</strong> posters
                <NextIcon />
              </Link>
              <p>By size</p>
              <ul className={styles.sizes}>
                {POSTER_SIZES.map((size) => (
                  <li key={size}>
                    <Link to={`/shop?size=${size}`}>
                      <strong>{POSTER_LABEL[size]}</strong> {formatRupees(menu.prices[size])}
                    </Link>
                  </li>
                ))}
              </ul>
              <Link to="/wall/empty" className={styles.build}>
                <img src={WALL_ROOMS[0].imageSmall} alt="" loading="lazy" />
                <span className={styles.hung}>
                  {menu.collections.slice(1, 4).map(({ slug, image }) => (
                    <img key={slug} src={image} alt="" loading="lazy" />
                  ))}
                </span>
                <strong>Build your own wall</strong>
                <NextIcon />
              </Link>
            </div>
            <CollectionLinks menu={menu} />
          </div>
        </div>
      )}

      {menu && (
        <div id="sets-menu" className={styles.drop} data-open={open === 'sets' || undefined} inert={open !== 'sets'}>
          <div className={styles.setsBox}><SetLinks sets={menu.sets} /></div>
        </div>
      )}

      {menu && (
        <dialog ref={sheet} className={styles.sheet} aria-label="Menu">
          <div className={styles.sheetTop}>
            <Link to="/" className={styles.wordmark}>
              <BrandMark className={styles.mark} />
              Pro Posters
            </Link>
            <button type="button" className={styles.menuButton} aria-label="Close the menu" onClick={() => sheet.current!.close()}>
              <CloseIcon />
            </button>
          </div>
          <div className={styles.sheetSearch}><SearchField id="menu-q" tone="dark" onSearch={() => sheet.current!.close()} /></div>
          <nav aria-label="Menu" className={styles.sheetPages}>
            <NavLink to="/shop">
              Posters <span>{menu.total}</span>
            </NavLink>
            {PAGES.map(({ to, label }) => (
              <NavLink key={to} to={to}>
                {label}
              </NavLink>
            ))}
          </nav>
          <h2 className={styles.sheetTitle}>Packs & sets</h2>
          <SetLinks sets={menu.sets} />
          <h2 className={styles.sheetTitle}>Collections</h2>
          <CollectionLinks menu={menu} />
          <nav aria-label="More" className={styles.sheetMore}>
            {MORE_PAGES.map(({ to, label }) => <NavLink key={to} to={to}>{label}</NavLink>)}
          </nav>
        </dialog>
      )}
    </header>
  );
}

/** The three ways to buy several prints at once, side by side so that the difference shows. */
function SetLinks({ sets }: { sets: ShopMenu['sets'] }) {
  return (
    <ul className={styles.sets}>
      {sets.map(({ to, name, about, count, from, images }) => (
        <li key={to}>
          <Link to={to} prefetch="intent">
            <span className={styles.setPicture} data-posters={images.length > 1 || undefined} aria-hidden="true">
              {images.map((image) => <img key={image} src={image} alt="" loading="lazy" />)}
            </span>
            <span className={styles.setWords}>
              <strong>{name}</strong>
              <span>{about}</span>
              <span>{count} {count === 1 ? 'set' : 'sets'} from {formatRupees(from)}</span>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

/** The biggest collections, each with its first poster. */
function CollectionLinks({ menu }: { menu: ShopMenu }) {
  return (
    <ul className={styles.collections}>
      {menu.collections.map(({ slug, name, count, image }) => (
        <li key={slug}>
          <Link to={`/collections/${slug}`} prefetch="intent">
            <img src={image} alt="" loading="lazy" width="210" height="297" />
            <span>
              <strong>{name}</strong>
              <span>{count} posters</span>
            </span>
          </Link>
        </li>
      ))}
      <li>
        <Link to="/collections" className={styles.allCollections}>
          <span aria-hidden="true">
            <NextIcon />
          </span>
          <strong>All {menu.allCollections > menu.collections.length && `${menu.allCollections} `}collections</strong>
        </Link>
      </li>
    </ul>
  );
}
