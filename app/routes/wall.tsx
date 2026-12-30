import { data, useLocation, useNavigate } from 'react-router';
import { biggestFirst } from '~/components/wall-cards';
import { WallBuyRow } from '~/components/wall-buy-row';
import { WallEditor } from '~/components/wall-editor';
import { shopData } from '~/data/index.server';
import { formatRupees } from '~/domain/money';
import { priceWall } from '~/domain/pricing';
import { formatSizeCm } from '~/domain/units';
import { countSizes, layoutWall, slotSizes } from '~/domain/walls';
import { useBag } from '~/lib/bag';
import { findSiteUrl, pageMeta } from '~/lib/page-meta';
import { useHydrated } from '~/lib/use-hydrated';
import { readWallLink, wallLink, type WallState } from '~/lib/wall-link';
import type { Route } from './+types/wall';
import styles from './wall.module.css';

export async function loader({ params }: Route.LoaderArgs) {
  const [walls, collections, products, rules] = await Promise.all([
    shopData.walls(),
    shopData.collections(),
    shopData.products(),
    shopData.rules(),
  ]);
  const wall = walls.find(({ slug }) => slug === params.slug);
  if (!wall) throw data(null, { status: 404 });
  const layouts = biggestFirst(walls).map((other) => ({
    slug: other.slug,
    name: other.name,
    price: priceWall(other, slotSizes(other), rules).total,
  }));
  return { wall, layouts, collections, products, prices: rules.poster, price: priceWall(wall, slotSizes(wall), rules) };
}

export const meta: Route.MetaFunction = ({ loaderData, matches }) => {
  if (!loaderData) return [{ title: 'Page not found | Pro Posters' }];
  const { wall, price } = loaderData;
  const size = formatSizeCm(layoutWall(wall.rows, wall.defaultGap).size);
  return pageMeta({
    title: `${wall.name} poster wall, ${size}`,
    description: `${wall.name} is a ready poster wall, ${size}, for ${formatRupees(price.total)}. Swap any print and see if it fits.`,
    image: wall.shareImage,
    siteUrl: findSiteUrl(matches),
  });
};

export default function WallPage({ loaderData }: Route.ComponentProps) {
  const { wall, layouts, collections, products, prices, price } = loaderData;
  const hydrated = useHydrated();
  const { search } = useLocation();
  const navigate = useNavigate();
  const { items, add, replace } = useBag();

  // The page is pre-rendered without knowing what comes after "?", so the first render ignores it.
  const link = readWallLink(hydrated ? search : '', wall, products);
  const editing = link.editing !== null && items.some(({ id }) => id === link.editing) ? link.editing : undefined;

  /** Keeps the address up to date, so Back, reload and a copied link all bring this wall back. */
  function remember(next: WallState) {
    window.history.replaceState(window.history.state, '', wallLink(wall.slug, next, editing));
  }

  function putInBag({ designs, gap }: WallState) {
    const item = { kind: 'wall' as const, wall: wall.slug, gap, designs: [...designs] };
    if (editing) replace(editing, item);
    else add(item);
    navigate('/cart');
  }

  return (
    <main>
      {link.missing > 0 && (
        <p className={styles.missing} role="alert">
          {link.missing === 1 ? 'One print' : `${link.missing} prints`} in this link{' '}
          {link.missing === 1 ? 'is' : 'are'} no longer sold. We put the original back.
        </p>
      )}
      <WallEditor
        key={wall.slug + (hydrated ? search : '')}
        wall={wall}
        layouts={layouts}
        collections={collections}
        prices={prices}
        products={products}
        initial={link}
        onChange={remember}
        heading={wall.name}
        lead={`${countSizes(slotSizes(wall))}, drawn to scale above a 90\u00a0cm desk. Tap a poster to change it.`}
      >
        {(now) => (
          <>
            <WallBuyRow price={price.total}>
              <button type="button" className="button" onClick={() => putInBag(now)}>
                {editing ? 'Save changes' : 'Add wall to bag'}
              </button>
            </WallBuyRow>
            {price.saving > 0 && (
              <p className={styles.saving}>
                {formatRupees(price.separately)} if bought one by one. The set saves you{' '}
                {formatRupees(price.saving)}, also when you swap designs.
              </p>
            )}
          </>
        )}
      </WallEditor>
    </main>
  );
}
