import { useEffect, useRef, type ReactNode } from 'react';
import { Form, Link, NavLink, useFetcher, useLocation } from 'react-router';
import { BrandMark } from '../brand-mark';
import { FileIcon, LeaveIcon, MoneyIcon, MoreIcon, OrdersIcon, PrinterIcon, SetIcon, SettingsIcon, ShopIcon, TodayIcon, WallIcon } from '../icons';
import styles from './frame.module.css';

/** `phone`: has a place in the bar at the bottom of a phone. The others are reached through "Shop" and "More". */
const PAGES = [
  { to: '/admin', label: 'Today', Icon: TodayIcon, phone: true },
  { to: '/admin/orders', label: 'Orders', Icon: OrdersIcon, phone: true },
  { to: '/admin/print', label: 'Print', Icon: PrinterIcon, phone: true },
  { to: '/admin/designs', label: 'Designs', Icon: ShopIcon, phone: false },
  { to: '/admin/walls', label: 'Walls', Icon: WallIcon, phone: false },
  { to: '/admin/sets', label: 'Sets', Icon: SetIcon, phone: false },
  { to: '/admin/files', label: 'Print files', Icon: FileIcon, phone: false },
  { to: '/admin/money', label: 'Money', Icon: MoneyIcon, phone: false },
  { to: '/admin/settings', label: 'Settings', Icon: SettingsIcon, phone: false },
  { to: '/admin/more', label: 'Storage', Icon: MoreIcon, phone: false },
] as const;
const SHOP = /^\/admin\/(designs|walls|sets|files)/;
const MORE = /^\/admin\/(more|money|settings)/;

interface PortalFrameProps {
  shop: 'fresh' | 'building' | 'changed';
  mayBuild: boolean;
  children: ReactNode;
}

/** The menu of the portal: at the side on a laptop, under the thumb on a phone. */
export function PortalFrame({ shop, mayBuild, children }: PortalFrameProps) {
  const { pathname } = useLocation();
  const main = useRef<HTMLElement>(null);
  const first = useRef(true);
  // Somebody who uses the keyboard goes on from the new page, not from the menu
  useEffect(() => {
    if (!first.current) main.current?.focus({ preventScroll: true });
    first.current = false;
  }, [pathname]);

  return (
    <div className={styles.portal}>
      <nav className={styles.rail} aria-label="Portal">
        <Link to="/admin" className={styles.brand}>
          <BrandMark />
          Pro Posters
        </Link>
        <ul>
          {PAGES.map(({ to, label, Icon, phone }) => (
            <li key={to} data-phone={phone || undefined}>
              <NavLink to={to} end={to === '/admin'}>
                <Icon />
                {label}
              </NavLink>
            </li>
          ))}
          <li data-phone="" data-only="">
            <Link to="/admin/designs" aria-current={SHOP.test(pathname) ? 'page' : undefined}>
              <ShopIcon />
              Shop
            </Link>
          </li>
          <li data-phone="" data-only="">
            <Link to="/admin/more" aria-current={MORE.test(pathname) ? 'page' : undefined}>
              <MoreIcon />
              More
            </Link>
          </li>
        </ul>
        <Form method="post" action="/admin/sign-out" className={styles.leave}>
          <button type="submit">
            <LeaveIcon />
            Sign out
          </button>
        </Form>
      </nav>
      <main ref={main} tabIndex={-1} className={styles.main}>
        {shop !== 'fresh' && <ShopNote building={shop === 'building'} mayBuild={mayBuild} />}
        {children}
      </main>
    </div>
  );
}

/** The pages of the shop are made in advance, so a change in the portal needs a new build to show. */
function ShopNote({ building, mayBuild }: { building: boolean; mayBuild: boolean }) {
  const build = useFetcher<{ problem: string | null }>();
  const going = building || build.state !== 'idle';
  return (
    <div className={styles.note} role="status">
      <p>
        {build.data?.problem ??
          (going ? 'The shop is being updated. That takes about three minutes.'
          : mayBuild ? 'Your changes are not in the shop yet.'
          : 'Your changes show after the next build of the shop.')}
      </p>
      {mayBuild && !going && (
        <build.Form method="post" action="/admin/more">
          <button type="submit" name="do" value="build">Update the shop</button>
        </build.Form>
      )}
    </div>
  );
}

/** The three parts of "Shop", on a phone. A laptop has them in its menu. */
export function ShopTabs() {
  return (
    <nav className={styles.tabs} aria-label="Shop">
      <NavLink to="/admin/designs">Designs</NavLink>
      <NavLink to="/admin/walls">Walls</NavLink>
      <NavLink to="/admin/sets">Sets</NavLink>
      <NavLink to="/admin/files">Print files</NavLink>
    </nav>
  );
}
