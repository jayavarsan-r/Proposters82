import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router';
import type { TopicLink } from '~/data/topics';
import { hangs, isListed, type Collection, type Product } from '~/domain/catalogue';
import type { ShopRules } from '~/domain/pricing';
import { findWallByCode, searchCatalogue } from '~/domain/search';
import type { SetCard as SetInList } from '~/domain/sets';
import { POSTER_LABEL, type PosterSize } from '~/domain/sizes';
import type { WallTemplate } from '~/domain/walls';
import { printsOf } from '~/lib/packs';
import { readShopLink, shopLink, type ShopFilters } from '~/lib/shop-link';
import { useHydrated } from '~/lib/use-hydrated';
import { wallWith } from '~/lib/wall-link';
import { CollectionRail } from './collection-rail';
import { SearchIcon } from './icons';
import { PackCard } from './pack-card';
import packStyles from './pack-card.module.css';
import { PosterBanner } from './poster-banner';
import { PrintGrid } from './print-grid';
import { SetCard } from './set-card';
import styles from './shop-page.module.css';
import { TopicLinks } from './topic-links';
import { biggestFirst, WallCards } from './wall-cards';
import { WallRow } from './wall-row';

interface ShopPageProps {
  products: Product[];
  collections: Collection[];
  walls: WallTemplate[];
  sets?: SetInList[];
  rules: ShopRules;
  /** The open collection. None on the main shop page. */
  collection?: Collection;
  /** People, teams and styles with a page of their own, and a few words about the collection. */
  topics?: readonly TopicLink[];
  about?: readonly string[];
}

/** More would be slow to draw. The search and the filters still look through all of them. */
const AT_FIRST = 60;
const MORE = 120;
/** How far a list was open, by visit. So Back leads to the same place in it. */
const opened = new Map<string, number>();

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

function ShopList({ products, collections, walls, sets = [], rules, collection, topics = [], about = [], initial }: ShopPageProps & { initial: ShopFilters }) {
  const [filters, setFilters] = useState(initial);
  const { query, size } = filters;
  const navigate = useNavigate();
  const { key, state } = useLocation();
  const [most, setMost] = useState(opened.get(key) ?? AT_FIRST);
  const field = useRef<HTMLInputElement>(null);
  const focusSearch = (state as { focusSearch?: boolean } | null)?.focusSearch === true;

  useEffect(() => {
    if (focusSearch) field.current?.focus();
  }, [focusSearch]);

  const inSize = (product: Product) => size === null || product.sizes.includes(size);
  const found = searchCatalogue(query, { products, collections, walls, sets });
  // Sets come in the sizes they are made of, so a chosen size is about single posters
  const foundSets = size === null ? found.sets : [];
  const sold = found.products.filter(inSize);
  const shown = collection ? sold.filter((product) => product.collections.includes(collection.slug)) : sold;
  const inside = products.filter((product) => isListed(product) && product.collections.includes(collection?.slug ?? ''));
  const ownWalls = biggestFirst(
    collection
      ? walls.filter(({ theme, defaultDesigns }) => theme === collection.slug || defaultDesigns.every((slug) => inside.some((product) => product.slug === slug)))
      : [],
  );
  // Without a wall of its own, the biggest ready wall that this collection can fill
  const buildLink = ownWalls.some(({ pack }) => !pack)
    ? `/wall/${ownWalls.find(({ pack }) => !pack)!.slug}`
    : wallWith(inside.filter(hangs), walls);
  // A search or a size is about single posters, so the sets step aside
  const showSets = ownWalls.length > 0 && !query.trim() && size === null;
  const amount = (number: number, one: string) => `${number} ${one}${number === 1 ? '' : 's'}`;
  const count = [
    found.walls.length > 0 && amount(found.walls.length, found.walls.every(({ pack }) => pack) ? 'pack' : 'wall'),
    foundSets.length > 0 && amount(foundSets.length, 'set'),
    (shown.length > 0 || found.walls.length + foundSets.length === 0) &&
      amount(shown.length, 'poster') + (size ? ` in ${POSTER_LABEL[size]}` : ''),
  ].filter(Boolean);

  function open(number: number) {
    setMost(number);
    opened.set(key, number);
  }

  /** Keeps the address up to date without a new page, so Back leaves the shop in one step. */
  function change(part: Partial<ShopFilters>) {
    const next = { ...filters, ...part };
    setFilters(next);
    open(AT_FIRST);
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
      {collection && (
        <PosterBanner title={collection.name} posters={inside} trail={[{ name: 'Posters', to: '/shop' }]}>
          {buildLink && (
            <Link to={buildLink} className="button">
              Build this wall
            </Link>
          )}
        </PosterBanner>
      )}
      <div className={styles.page}>
        {!collection && <h1>All posters</h1>}
        <div className={styles.top}>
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

        <CollectionRail collections={collections} products={products} filters={filters} current={collection?.slug} />

        {showSets && (
          <>
            <h2 className={styles.setsTitle}>Walls and packs</h2>
            <div className={styles.sets}>
              {ownWalls.some(({ pack }) => !pack) && (
                <WallCards walls={ownWalls.filter(({ pack }) => !pack)} products={products} rules={rules} />
              )}
              {ownWalls.filter(({ pack }) => pack).map((pack) => (
                <PackCard key={pack.slug} pack={pack} products={products} rules={rules} />
              ))}
            </div>
            <h2 className={styles.setsTitle}>Single posters</h2>
          </>
        )}

        <p role="status" className={styles.count}>
          {count.join(', ').replace(/, ([^,]*)$/, ' and $1')}
          {query.trim() && ` for “${query.trim()}”`}
        </p>

        {found.walls.length > 0 && (
          <ul className={styles.walls} aria-label="Walls">
            {found.walls.map((wall) => (
              <li key={wall.slug}>
                <WallRow
                  wall={wall}
                  rules={rules}
                  prints={printsOf(wall, products)}
                />
              </li>
            ))}
          </ul>
        )}

        {foundSets.length > 0 && (
          <section aria-label="Split posters and wall collections" className={`${packStyles.cards} ${packStyles.rooms} ${styles.found}`}>
            {foundSets.map((set) => <SetCard key={set.slug} set={set} rules={rules} />)}
          </section>
        )}

        {shown.length > 0 && <PrintGrid products={shown.slice(0, most)} prices={rules.poster} size={size} first />}
        {shown.length > most && (
          <div className={styles.further}>
            <p>{most} of {shown.length} posters</p>
            <button type="button" className="button button-quiet" onClick={() => open(most + MORE)}>Show {Math.min(MORE, shown.length - most)} more</button>
          </div>
        )}

        {shown.length === 0 && found.walls.length + foundSets.length === 0 && (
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

        {(topics.length > 0 || about.length > 0) && (
          <section className={styles.end} aria-labelledby="end-title">
            <h2 id="end-title">{collection ? `More about ${collection.name}` : 'Looking for somebody?'}</h2>
            {about.map((text) => <p key={text}>{text}</p>)}
            <TopicLinks topics={topics} label="People, teams and styles" />
            <p><Link to="/posters" className="text-link">All posters by name</Link></p>
          </section>
        )}
      </div>
    </main>
  );
}
