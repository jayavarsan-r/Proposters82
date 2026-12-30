import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router';
import type { Collection, Product } from '~/domain/catalogue';
import type { ShopRules } from '~/domain/pricing';
import { findWallByCode, searchCatalogue } from '~/domain/search';
import { POSTER_LABEL, type PosterSize } from '~/domain/sizes';
import { fillWall, slotSizes, type WallTemplate } from '~/domain/walls';
import { readShopLink, shopLink, type ShopFilters } from '~/lib/shop-link';
import { useHydrated } from '~/lib/use-hydrated';
import { startingWall, wallLink } from '~/lib/wall-link';
import { SearchIcon } from './icons';
import { PrintGrid } from './print-grid';
import { StarBanner } from './star-banner';
import styles from './shop-page.module.css';
import { biggestFirst } from './wall-cards';
import { WallRow } from './wall-row';

interface ShopPageProps {
  products: Product[];
  collections: Collection[];
  walls: WallTemplate[];
  rules: ShopRules;
  /** The open collection. None on the main shop page. */
  collection?: Collection;
}

export function ShopPage(props: ShopPageProps) {
  const hydrated = useHydrated();
  const { key, search } = useLocation();
  // Pages are pre-rendered without knowing what comes after "?", so the first render ignores it.
  // A new location starts the list again. Typing does not make one: see `change` below.
  return (
    <ShopList
      key={hydrated ? key : 'first'}
      {...props}
      initial={hydrated ? readShopLink(search) : { query: '', size: null }}
    />
  );
}

function ShopList({ products, collections, walls, rules, collection, initial }: ShopPageProps & { initial: ShopFilters }) {
  const [filters, setFilters] = useState(initial);
  const { query, size } = filters;
  const navigate = useNavigate();
  const { state } = useLocation();
  const field = useRef<HTMLInputElement>(null);
  const focusSearch = (state as { focusSearch?: boolean } | null)?.focusSearch === true;

  useEffect(() => {
    if (focusSearch) field.current?.focus();
  }, [focusSearch]);

  const inSize = (product: Product) => size === null || product.sizes.includes(size);
  const found = searchCatalogue(query, { products, collections, walls });
  const sold = found.products.filter(inSize);
  const shown = collection ? sold.filter((product) => product.collections.includes(collection.slug)) : sold;
  // The biggest ready wall that this star alone can fill
  const starWall = biggestFirst(collection?.star ? walls : []).flatMap((wall) => {
    const designs = fillWall(slotSizes(wall), products.filter((product) => product.collections.includes(collection!.slug)));
    return designs ? wallLink(wall.slug, { ...startingWall(wall), designs }) : [];
  })[0];
  const amount = (number: number, one: string) => `${number} ${one}${number === 1 ? '' : 's'}`;
  const count = [
    found.walls.length > 0 && amount(found.walls.length, 'wall'),
    (shown.length > 0 || found.walls.length === 0) &&
      amount(shown.length, 'poster') + (size ? ` in ${POSTER_LABEL[size]}` : ''),
  ].filter(Boolean);

  /** Keeps the address up to date without a new page, so Back leaves the shop in one step. */
  function change(part: Partial<ShopFilters>) {
    const next = { ...filters, ...part };
    setFilters(next);
    window.history.replaceState(window.history.state, '', shopLink(next, collection?.slug));
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    const wall = findWallByCode(query, walls);
    if (wall) navigate(`/wall/${wall.slug}`);
    // Closes the phone keyboard, so the results are in view.
    else field.current?.blur();
  }

  return (
    <main>
      {collection?.star && (
        <StarBanner star={collection.star}>
          <h1>{collection.name}</h1>
          <p>The wall in the picture is an example. The posters below are ready to order.</p>
          {starWall && (
            <Link to={starWall} className="button">
              Build a {collection.name} wall
            </Link>
          )}
        </StarBanner>
      )}
      <div className={styles.page}>
        <div className={styles.top}>
          {!collection?.star && <h1>{collection?.name ?? 'All posters'}</h1>}
          <search>
            <form action="/shop" onSubmit={submit} className={styles.search}>
              <label htmlFor="q" className="visually-hidden">
                Search posters, or type a wall code
              </label>
              <SearchIcon />
              <input
                ref={field}
                id="q"
                name="q"
                type="search"
                enterKeyHint="search"
                autoComplete="off"
                maxLength={80}
                placeholder="Poster, theme or wall code"
                value={query}
                onChange={(event) => change({ query: event.target.value })}
              />
            </form>
          </search>
        </div>

        <div className={styles.filters}>
          <nav aria-label="Collections" className={styles.collections}>
            {[{ slug: undefined, name: 'All' }, ...collections].map(({ slug, name }) => (
              <Link key={name} to={shopLink(filters, slug)} aria-current={slug === collection?.slug ? 'page' : undefined}>
                {name}
              </Link>
            ))}
          </nav>
          <fieldset className={styles.sizes}>
            <legend className="visually-hidden">Poster size</legend>
            {([null, 'a3', 'a4', 'a6'] as (PosterSize | null)[]).map((option) => (
              <label key={option}>
                <input type="radio" name="size" checked={size === option} onChange={() => change({ size: option })} />
                {option ? POSTER_LABEL[option] : 'Any size'}
              </label>
            ))}
          </fieldset>
        </div>

        <p role="status" className={styles.count}>
          {count.join(' and ')}
          {query.trim() && ` for “${query.trim()}”`}
        </p>

        {found.walls.length > 0 && (
          <ul className={styles.walls} aria-label="Walls">
            {found.walls.map((wall) => (
              <li key={wall.slug}>
                <WallRow
                  wall={wall}
                  rules={rules}
                  prints={wall.defaultDesigns.flatMap((slug) => products.find((product) => product.slug === slug) ?? [])}
                />
              </li>
            ))}
          </ul>
        )}

        {shown.length > 0 && <PrintGrid products={shown} prices={rules.poster} size={size} />}

        {shown.length === 0 && found.walls.length === 0 && (
          <div className={styles.empty}>
            <h2>Nothing matches.</h2>
            <p>
              {collection && sold.length > 0
                ? `There ${sold.length === 1 ? 'is 1 match' : `are ${sold.length} matches`} outside ${collection.name}.`
                : 'Try a shorter word, in Tamil or English. Or tell us what you want on your wall.'}
            </p>
            <div>
              {collection && sold.length > 0 && (
                <Link to={shopLink(filters)} className="button button-quiet">
                  Search all posters
                </Link>
              )}
              <Link to="/shop" className="button button-quiet">
                Clear filters
              </Link>
              <Link to="/customize" className="text-link">
                Ask us to make it
              </Link>
            </div>
          </div>
        )}
      </div>
    </main>
  );
}
