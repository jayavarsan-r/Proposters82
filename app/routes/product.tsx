import { useState } from 'react';
import { data, Link, useLocation } from 'react-router';
import { PosterGallery } from '~/components/poster-gallery';
import { PrintGrid } from '~/components/print-grid';
import { WallDemo, type DemoPoster } from '~/components/wall-demo';
import { shopData } from '~/data/index.server';
import { hangs, isListed, type Collection, type Product } from '~/domain/catalogue';
import { formatRupees } from '~/domain/money';
import { posterPrice, quoteBag, type ShopRules } from '~/domain/pricing';
import { FINISHED, POSTER_LABEL, type PosterSize } from '~/domain/sizes';
import { formatSizeCm } from '~/domain/units';
import type { WallTemplate } from '~/domain/walls';
import { MOST_OF_ONE, readBag, useBag } from '~/lib/bag';
import { findSiteUrl, pageMeta } from '~/lib/page-meta';
import { isPosterSize, productLink } from '~/lib/shop-link';
import { useHydrated } from '~/lib/use-hydrated';
import { tryOnWallLink } from '~/lib/wall-link';
import type { Route } from './+types/product';
import styles from './product.module.css';

export async function loader({ params }: Route.LoaderArgs) {
  const [products, collections, walls, rules] = await Promise.all([
    shopData.products(),
    shopData.collections(),
    shopData.walls(),
    shopData.rules(),
  ]);
  const product = products.find(({ slug }) => slug === params.slug);
  if (!product || !isListed(product)) throw data(null, { status: 404 });
  const collection = collections.find(({ slug }) => slug === product.collections[0]);
  return { product, collection, products, walls, rules };
}

export const meta: Route.MetaFunction = ({ loaderData, matches }) => {
  if (!loaderData) return [{ title: 'Page not found | Pro Posters' }];
  const { product, rules } = loaderData;
  const prices = product.sizes.map((size) => `${POSTER_LABEL[size]} ${formatRupees(posterPrice(size, rules, product))}`);
  return pageMeta({
    title: `${[product.title, product.titleTamil].filter(Boolean).join(' ')} poster`,
    description: `${product.description}. ${prices.join(', ')}. Printed in Tamil Nadu.`,
    image: product.shareImage,
    siteUrl: findSiteUrl(matches),
  });
};

export default function ProductPage({ loaderData }: Route.ComponentProps) {
  const { product, collection, products, rules } = loaderData;
  const hydrated = useHydrated();
  const { search } = useLocation();
  const asked = new URLSearchParams(hydrated ? search : '').get('size');
  const start =
    isPosterSize(asked) && product.sizes.includes(asked) ? asked
    : product.sizes.includes('a4') ? 'a4'
    : product.sizes[0]!;

  const others = products.filter((other) => isListed(other) && other.slug !== product.slug);
  const more = [
    ...others.filter((other) => other.collections[0] === product.collections[0]),
    ...others.filter((other) => other.collections[0] !== product.collections[0]),
  ];
  const pool = hangs(product) ? wallAround(product, more) : [];

  return (
    <main>
      <BuyPrint key={`${product.slug} ${start}`} {...loaderData} collection={collection} start={start} />
      {pool.length > 0 && (
        <WallDemo key={product.slug} id="build" pool={pool} rules={rules}>
          <h2 id="build-title">Build a wall around it</h2>
          <p>Tap a poster to hang it next to {product.title}. The rest move up by themselves.</p>
        </WallDemo>
      )}
      <section className="section" aria-labelledby="more-title">
        <div>
          <div className={styles.moreHeading}>
            <h2 id="more-title">More like this</h2>
            {collection && (
              <Link to={`/collections/${collection.slug}`} className="text-link">
                See all {collection.name}
              </Link>
            )}
          </div>
          <PrintGrid products={more.slice(0, 4)} prices={rules.poster} />
        </div>
      </section>
    </main>
  );
}

/** The sizes on that wall, over and over. A design that is not sold in one takes its largest. */
const WALL_SIZES: readonly PosterSize[] = ['a4', 'a3', 'a4', 'a6', 'a6', 'a3', 'a6'];

/** This poster, and twelve that go with it. */
const wallAround = (product: Product, more: readonly Product[]): DemoPoster[] =>
  [product, ...more.filter(hangs).slice(0, 12)].map(({ slug, title, image, imageSmall, sizes }, index) => {
    const wanted = WALL_SIZES[index % WALL_SIZES.length]!;
    return { product: { slug, title, image, imageSmall }, size: sizes.includes(wanted) ? wanted : sizes[0]! };
  });

interface BuyPrintProps {
  product: Product;
  products: Product[];
  walls: WallTemplate[];
  rules: ShopRules;
  collection: Collection | undefined;
  start: PosterSize;
}

function BuyPrint({ product, products, walls, rules, collection, start }: BuyPrintProps) {
  const [size, setSize] = useState<PosterSize>(start);
  const [added, setAdded] = useState<PosterSize | null>(null);
  const [picture, setPicture] = useState(0);
  const { items, addPoster } = useBag();
  const wallLink = hangs(product) ? tryOnWallLink(product.slug, size, walls) : null;
  const enlarged = product.enlarged?.includes(size);
  const least = rules.minimumPieces.a6;

  const inBag = items.find((item) => item.kind === 'poster' && item.design === product.slug && item.size === size);
  const full = inBag?.kind === 'poster' && inBag.quantity >= MOST_OF_ONE;
  // Sets do not count for the fewest A6 prints, so they need not be known here
  const lines = readBag(items, walls, products, []).groups.map(({ line }) => line);
  const shortA6 = quoteBag(lines, 'pickup', rules).blockers.find(
    (blocker) => blocker.reason === 'piecesShort' && blocker.item === 'a6',
  );

  function choose(next: PosterSize) {
    setSize(next);
    setAdded(null);
    window.history.replaceState(window.history.state, '', productLink(product.slug, next));
  }

  return (
    <section className={styles.product} aria-labelledby="print-title">
      <PosterGallery product={product} size={size} at={picture} onShow={setPicture} />

      <div className={styles.buy}>
        <div className={styles.about}>
          {collection && (
            <Link to={`/collections/${collection.slug}`} className={styles.collection}>
              {collection.name}
            </Link>
          )}
          <h1 id="print-title">
            {product.title} {product.titleTamil && <span lang="ta">{product.titleTamil}</span>}
          </h1>
          <p className={styles.price}>{formatRupees(posterPrice(size, rules, product))}</p>
        </div>

        <fieldset className={styles.sizes}>
          <legend>{product.sizes.length === 1 ? 'Comes in one size' : 'Pick a size'}</legend>
          {product.sizes.map((option) => (
            <label key={option}>
              <input type="radio" name="size" checked={size === option} onChange={() => choose(option)} />
              <strong>{POSTER_LABEL[option]}</strong>
              <span>{formatSizeCm(FINISHED[option])}</span>
              <span className={styles.each}>{formatRupees(posterPrice(option, rules, product))}</span>
            </label>
          ))}
        </fieldset>
        {enlarged && (
          <p className={styles.small}>
            {POSTER_LABEL[size]} is bigger than this design was made for, so it is a little softer up close. We check it
            before we print.
          </p>
        )}

        <button
          type="button"
          className={`button ${styles.add}`}
          disabled={full}
          onClick={() => {
            addPoster(product.slug, size);
            setAdded(size);
          }}
        >
          Add to bag <span>{formatRupees(posterPrice(size, rules, product))}</span>
        </button>

        <div className={styles.after}>
          <p role="status">
            {added && (
              <>
                {inBag?.kind === 'poster' && inBag.quantity > 1 ? `${inBag.quantity} × ` : ''}
                {product.title}, {POSTER_LABEL[added]} in your bag.
                {shortA6?.reason === 'piecesShort' && ` ${shortA6.addMore} more A6 to go, any design.`}
                {full && ' That is the most of one poster we take online.'}
              </>
            )}
            {!added && size === 'a6' && `A6 posters start at ${least} pieces. Mix any designs.`}
          </p>
          <div>
            {added && (
              <Link to="/cart" className="text-link">
                Go to bag
              </Link>
            )}
            {wallLink && (
              <Link to={wallLink} className="text-link">
                {/* Every other poster on that wall can be changed too */}
                Try it on a wall
              </Link>
            )}
          </div>
        </div>

        <div className={styles.details}>
          <details open>
            <summary>About this poster</summary>
            <p>
              {product.description}. {collection && `From our ${collection.name} collection.`} Code {product.sku}.
            </p>
          </details>
          <details>
            <summary>Size and print</summary>
            <ul>
              {product.sizes.map((option) => (
                <li key={option}>
                  {POSTER_LABEL[option]} is {formatSizeCm(FINISHED[option])}
                  {product.enlarged?.includes(option) && ', larger than the original design, so a little softer up close'}
                </li>
              ))}
              <li>These are the true paper sizes, so the poster fits a normal {product.sizes.map((option) => POSTER_LABEL[option]).join(' or ')} frame</li>
              <li>Square corners, no border added, frame not included</li>
              <li>Printed in Tamil Nadu after you order</li>
            </ul>
          </details>
          <details>
            <summary>How to hang it</summary>
            <ol>
              <li>Wipe the wall and let it dry.</li>
              <li>Hold the poster with its middle at eye level, and mark the two top corners with a pencil.</li>
              <li>Put removable tape or putty behind all four corners. Test it on a hidden spot of the wall first.</li>
              <li>Press the top corners on the marks, then smooth the paper down.</li>
            </ol>
          </details>
          <details>
            <summary>Delivery and pickup</summary>
            <p>
              Delivery is {formatRupees(rules.delivery.charge)}, and free from {formatRupees(rules.delivery.freeFrom)}. We
              deliver in Tamil Nadu only for now, from {formatRupees(rules.delivery.minimumOrder)}. Stall pickup is free for
              an order of any size. You order on WhatsApp and pay by UPI after we confirm.
            </p>
          </details>
        </div>
      </div>
    </section>
  );
}
