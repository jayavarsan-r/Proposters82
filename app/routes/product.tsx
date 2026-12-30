import { useState } from 'react';
import { data, Link, useLocation } from 'react-router';
import { PrintGrid } from '~/components/print-grid';
import { SizeScene } from '~/components/size-scene';
import { shopData } from '~/data/index.server';
import type { Collection, Product } from '~/domain/catalogue';
import { formatRupees } from '~/domain/money';
import { quoteBag, type ShopRules } from '~/domain/pricing';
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
  if (!product) throw data(null, { status: 404 });
  const collection = collections.find(({ slug }) => slug === product.collections[0]);
  return { product, collection, products, walls, rules };
}

export const meta: Route.MetaFunction = ({ loaderData, matches }) => {
  if (!loaderData) return [{ title: 'Page not found | Pro Posters' }];
  const { product, rules } = loaderData;
  const prices = product.sizes.map((size) => `${POSTER_LABEL[size]} ${formatRupees(rules.poster[size])}`);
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

  const others = products.filter(({ slug }) => slug !== product.slug);
  const more = [
    ...others.filter((other) => other.collections[0] === product.collections[0]),
    ...others.filter((other) => other.collections[0] !== product.collections[0]),
  ].slice(0, 4);

  return (
    <main>
      <BuyPrint key={`${product.slug} ${start}`} {...loaderData} collection={collection} start={start} />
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
          <PrintGrid products={more} prices={rules.poster} />
        </div>
      </section>
    </main>
  );
}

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
  const { items, addPoster } = useBag();
  const wallLink = tryOnWallLink(product.slug, size, walls);
  const least = rules.minimumPieces.a6;

  const inBag = items.find((item) => item.kind === 'poster' && item.design === product.slug && item.size === size);
  const full = inBag?.kind === 'poster' && inBag.quantity >= MOST_OF_ONE;
  const lines = readBag(items, walls, products).groups.map(({ line }) => line);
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
      <div className={styles.picture}>
        <img src={product.image} alt={product.description} width="750" height="1061" fetchPriority="high" />
      </div>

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
          <p className={styles.price}>{formatRupees(rules.poster[size])}</p>
        </div>

        {product.sizes.length === 1 ? (
          <p>
            {POSTER_LABEL[size]}, {formatSizeCm(FINISHED[size])}
          </p>
        ) : (
          <fieldset className={styles.sizes}>
            <legend className="visually-hidden">Size</legend>
            {product.sizes.map((option) => (
              <label key={option}>
                <input type="radio" name="size" checked={size === option} onChange={() => choose(option)} />
                <strong>{POSTER_LABEL[option]}</strong>
                <span>{formatSizeCm(FINISHED[option])}</span>
              </label>
            ))}
          </fieldset>
        )}

        <button
          type="button"
          className="button"
          disabled={full}
          onClick={() => {
            addPoster(product.slug, size);
            setAdded(size);
          }}
        >
          Add to bag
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
                Try on my wall
              </Link>
            )}
          </div>
        </div>

        <SizeScene product={product} size={size} />

        <p className={styles.small}>
          Printed in Tamil Nadu. Delivery {formatRupees(rules.delivery.charge)}, free from{' '}
          {formatRupees(rules.delivery.freeFrom)}, in Tamil Nadu only for now. Stall pickup is free. Code {product.sku}.
        </p>
      </div>
    </section>
  );
}
