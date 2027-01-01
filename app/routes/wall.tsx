import { useEffect } from 'react';
import { data, useLocation, useNavigate } from 'react-router';
import { biggestFirst } from '~/components/wall-cards';
import { WallBuyRow } from '~/components/wall-buy-row';
import { WallEditor } from '~/components/wall-editor';
import { shopData } from '~/data/index.server';
import { sizesOf } from '~/domain/arrange';
import { hangs } from '~/domain/catalogue';
import { formatRupees } from '~/domain/money';
import { priceWall } from '~/domain/pricing';
import { formatSizeCm } from '~/domain/units';
import { countSizes, EMPTY_WALL, findWall, layoutWall, slotSizes } from '~/domain/walls';
import { useBag } from '~/lib/bag';
import { useCount } from '~/lib/count';
import { useDrafts } from '~/lib/drafts';
import { isSplit, printsOf, toBagItem } from '~/lib/packs';
import { findSiteUrl, pageMeta } from '~/lib/page-meta';
import { wallFacts } from '~/lib/structured-data';
import { cutOf, findDesign } from '~/lib/own-photos';
import { ownProducts, usePhotoBox } from '~/lib/photo-box';
import { useHydrated } from '~/lib/use-hydrated';
import { readWallLink, wallLink, wallOfLink, type WallState } from '~/lib/wall-link';
import type { Route } from './+types/wall';
import styles from './wall.module.css';

export async function loader({ params }: Route.LoaderArgs) {
  const [walls, older, collections, products, rules] = await Promise.all([
    shopData.walls(),
    shopData.olderWalls(),
    shopData.collections(),
    shopData.products(),
    shopData.rules(),
  ]);
  const wall = findWall(params.slug, walls);
  if (!wall) throw data(null, { status: 404 });
  const layouts = biggestFirst(walls.filter(({ pack }) => !pack)).map((other) => ({
    slug: other.slug,
    name: other.name,
    price: priceWall(other, slotSizes(other), rules, printsOf(other, products)).total,
  }));
  return {
    now: wall,
    // One with a design that is no longer sold cannot be shown as it was
    older: older.filter((one) => one.slug === wall.slug && printsOf(one, products).length === one.defaultDesigns.length),
    layouts, collections, // Nobody reads about a poster here, and there are many
    products: products.filter(hangs).map((product) => ({ ...product, description: '', searchWords: [], shareImage: null })), rules,
  };
}

export const meta: Route.MetaFunction = ({ loaderData, matches }) => {
  if (!loaderData) return [{ title: 'Page not found | Pro Posters' }];
  const { now: wall, products, rules } = loaderData;
  const siteUrl = findSiteUrl(matches);
  if (wall.slug === EMPTY_WALL.slug) {
    return pageMeta({
      title: 'Poster wall maker: build your own wall',
      description: 'Start with an empty wall, hang A3, A4 and A6 posters where you like, and see the real size and price. Free, without an account.',
      image: null,
      siteUrl,
      trail: [{ name: 'Walls', to: '/wall' }, { name: 'Your wall', to: '/wall/empty' }],
    });
  }
  const measured = layoutWall(wall.rows, wall.defaultGap).size;
  const size = formatSizeCm(measured);
  const { total } = priceWall(wall, slotSizes(wall), rules, printsOf(wall, products));
  const split = isSplit(wall, products);
  const name = `${wall.name} ${split ? 'split poster' : wall.pack ? 'poster combo pack' : 'poster wall'}`;
  const description = split
    ? `${wall.name} is one big picture on ${countSizes(slotSizes(wall))}, ${size}, for ${formatRupees(total)}. See if it fits your wall.`
    : `${wall.name}: ${countSizes(slotSizes(wall))} that hang together, ${size}, for ${formatRupees(total)}. Swap any print and see if it fits your wall.`;
  const list = split ? { name: 'Split posters', to: '/splits' } : wall.pack ? { name: 'Combo packs', to: '/packs' } : { name: 'Walls', to: '/wall' };
  return pageMeta({
    title: `${name}, ${size}`,
    description,
    image: wall.shareImage,
    siteUrl,
    trail: [list, { name: wall.name, to: `/wall/${wall.slug}` }],
    about: (site) => [wallFacts(wall, name, description, measured, total, site)],
  });
};

export default function WallPage({ loaderData }: Route.ComponentProps) {
  const { now, older, layouts, collections, products, rules } = loaderData;
  const hydrated = useHydrated();
  const { pathname, search, key } = useLocation();
  const navigate = useNavigate();
  const { items, add, replace } = useBag();
  const { drafts } = useDrafts();
  const count = useCount();
  const box = usePhotoBox();
  const wall = wallOfLink(hydrated ? search : '', now, older);
  const empty = wall.slug === EMPTY_WALL.slug;
  useEffect(() => count('wallOpened', now.slug), [count, now.slug]);

  // The page is pre-rendered without knowing what comes after "?", so the first render ignores it.
  const link = readWallLink(hydrated ? search : '', wall, products);
  const editing = link.editing !== null && items.some(({ id }) => id === link.editing) ? link.editing : undefined;
  const draft = hydrated ? drafts.find(({ id }) => id === link.draft) : undefined;
  // Own photos hang like any design. They come first, because they were just added
  const all = [...ownProducts(box).filter(hangs), ...products];
  const photosElsewhere =
    box.status !== 'opening' && link.designs.some((slug) => cutOf(slug) !== null && !box.cuts.some(({ id }) => id === cutOf(slug)));
  const price = (now: WallState) => priceWall(wall, sizesOf(wall, now.free), rules, now.designs.map((slug) => findDesign(slug, products)));
  // Only for a wall that is still as it was saved: after a change, another price is no surprise
  const asSaved = draft !== undefined && link.missing === 0 && draft.link === pathname + search.split('&draft=')[0]!;
  const newPrice = asSaved ? price(link).total : null;

  /** Keeps the address up to date, so Back, reload and a copied link all bring this wall back. */
  function remember(next: WallState) {
    // Choosing a print is no change yet
    if (wallLink(wall, { ...next, selected: 0 }) !== wallLink(wall, { ...link, selected: 0 })) count('firstEdit', now.slug);
    const more = { ...(editing && { edit: editing }), ...(draft && { draft: draft.id }) };
    window.history.replaceState(window.history.state, '', wallLink(wall, next, more));
  }

  function putInBag(now: WallState) {
    const item = toBagItem(wall, now);
    if (editing) replace(editing, item);
    else {
      add(item);
      count('wallAdded', wall.slug, true);
    }
    navigate('/cart');
  }

  return (
    <main>
      {link.missing > 0 && (
        <p className={styles.missing} role="alert">
          {link.missing === 1 ? 'One print' : `${link.missing} prints`} in this link{' '}
          {link.missing === 1 ? 'is' : 'are'} no longer sold. We{' '}
          {link.free ? `took ${link.missing === 1 ? 'it' : 'them'} off the wall.` : 'put the original back.'}
        </p>
      )}
      {draft && newPrice !== null && newPrice !== draft.price && (
        <p className={styles.missing} role="alert">
          This wall was {formatRupees(draft.price)} when you saved it. It is now {formatRupees(newPrice)}.
        </p>
      )}
      {photosElsewhere && (
        <p className={styles.missing} role="status">
          Someone’s own photo hangs here. Photos stay on their phone, so you see an empty place. Tap it to use one of yours.
        </p>
      )}
      <WallEditor
        key={`${wall.slug} ${key} ${hydrated}`}
        wall={wall}
        layouts={layouts}
        collections={collections}
        rules={rules}
        products={all}
        initial={link}
        onChange={remember}
        heading={wall.name}
        lead={
          empty
            ? 'Add posters one at a time and hang them where you like. Everything is drawn to scale.'
            : isSplit(wall, products)
              ? `One picture on ${countSizes(slotSizes(wall))}, drawn to scale.`
              : `${countSizes(slotSizes(wall))}, drawn to scale. Tap a poster to change it.`
        }
      >
        {(now) => {
          const { total, saving, separately } = price(now);
          return (
            <>
              <WallBuyRow price={total}>
                <button type="button" className="button" disabled={now.designs.length === 0} onClick={() => putInBag(now)}>
                  {editing ? 'Save changes' : wall.pack ? 'Add pack to bag' : 'Add wall to bag'}
                </button>
              </WallBuyRow>
              {saving > 0 && (
                <p className={styles.saving}>
                  {formatRupees(separately)} if bought one by one. The set saves you {formatRupees(saving)}, also when
                  you swap designs.
                </p>
              )}
            </>
          );
        }}
      </WallEditor>
    </main>
  );
}
