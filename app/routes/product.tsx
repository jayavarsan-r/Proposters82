import { useState } from 'react';
import { data, Link, useLocation } from 'react-router';
import { Crumbs } from '~/components/crumbs';
import { OfferDetails } from '~/components/offers';
import { PosterGallery } from '~/components/poster-gallery';
import { PrintGrid } from '~/components/print-grid';
import { WallDemo, type DemoPoster } from '~/components/wall-demo';
import { TopicLinks } from '~/components/topic-links';
import { searchName } from '~/data/collection-words';
import { shopData } from '~/data/index.server';
import { postersLike } from '~/data/similar';
import { openTopics, toLink, topicsOf } from '~/data/topics';
import { hangs, isListed, type Collection, type Product } from '~/domain/catalogue';
import { formatRupees } from '~/domain/money';
import { posterPrice, type ShopRules } from '~/domain/pricing';
import { FINISHED, POSTER_LABEL, type PosterSize } from '~/domain/sizes';
import { formatSizeCm, formatSizeInches } from '~/domain/units';
import type { WallTemplate } from '~/domain/walls';
import { countA6, MOST_OF_ONE, useBag } from '~/lib/bag';
import { findSiteUrl, pageMeta, shorten, type Crumb } from '~/lib/page-meta';
import { firstSentence, posterName, pricesText, sentence } from '~/lib/page-words';
import { isPosterSize, productLink, topicPath } from '~/lib/shop-link';
import { FINISH, PAPER } from '~/lib/shop-words';
import { posterFacts } from '~/lib/structured-data';
import { useHydrated } from '~/lib/use-hydrated';
import { tryOnWallLink } from '~/lib/wall-link';
import type { Route } from './+types/product';
import styles from './product.module.css';

/** "Anime and game" is a shelf with two kinds of posters, and one poster is only one of them. */
const oneTheme = (name: string) => (name.includes(' and ') ? undefined : name);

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
  const open = openTopics(products);
  const topics = topicsOf(product, open);
  // This page needs no more of a thousand posters than these
  const like = postersLike(product, products, open);
  return {
    product,
    collection,
    /** What people would call it in a search: the person, the team or the series, or else the collection. */
    theme: topics.find(({ group }) => group !== 'styles')?.name ?? (collection && oneTheme(searchName(collection))),
    topics: topics.map(toLink),
    more: like.slice(0, 8),
    pool: hangs(product) ? wallAround(product, like) : [],
    walls,
    rules,
  };
}

/** The pages above this one: its collection, and the narrowest topic. */
const trailOf = ({ collection, topics }: Pick<Route.ComponentProps['loaderData'], 'collection' | 'topics'>): Crumb[] => [
  { name: 'Posters', to: '/shop' },
  ...(collection ? [{ name: collection.name, to: `/collections/${collection.slug}` }] : []),
  ...topics.slice(0, 1).map(({ slug, name }) => ({ name, to: topicPath(slug) })),
];

export const meta: Route.MetaFunction = ({ loaderData, matches }) => {
  if (!loaderData) return [{ title: 'Page not found | Pro Posters' }];
  const { product, theme, rules } = loaderData;
  const name = posterName(product, theme);
  return pageMeta({
    title: name,
    description: shorten([`${firstSentence(product.description)}`, `${theme ? `${theme} poster` : 'Poster'} in ${pricesText(product.sizes, rules, product)}.`, 'Printed in Tamil Nadu.']),
    image: product.shareImage,
    siteUrl: findSiteUrl(matches),
    trail: [...trailOf(loaderData), { name: product.title, to: productLink(product.slug) }],
    about: (siteUrl) => [posterFacts(product, name, firstSentence(product.description), rules, siteUrl)],
  });
};

export default function ProductPage({ loaderData }: Route.ComponentProps) {
  const { product, collection, topics, more, pool, rules } = loaderData;
  const hydrated = useHydrated();
  const { search } = useLocation();
  const asked = new URLSearchParams(hydrated ? search : '').get('size');
  const start =
    isPosterSize(asked) && product.sizes.includes(asked) ? asked
    : product.sizes.includes('a4') ? 'a4'
    : product.sizes[0]!;

  return (
    <main>
      <BuyPrint key={`${product.slug} ${start}`} {...loaderData} collection={collection} trail={trailOf(loaderData)} start={start} />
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
          <PrintGrid products={more} prices={rules.poster} />
          {topics.length > 0 && (
            <div className={styles.topics}>
              <TopicLinks topics={topics} label="More posters about the same" />
            </div>
          )}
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
  walls: WallTemplate[];
  rules: ShopRules;
  collection: Collection | undefined;
  trail: readonly Crumb[];
  start: PosterSize;
}

function BuyPrint({ product, walls, rules, collection, trail, start }: BuyPrintProps) {
  const [size, setSize] = useState<PosterSize>(start);
  const [added, setAdded] = useState<PosterSize | null>(null);
  const [picture, setPicture] = useState(0);
  const { items, addPoster } = useBag();
  const wallLink = hangs(product) ? tryOnWallLink(product.slug, size, walls) : null;
  const enlarged = product.enlarged?.includes(size);
  const least = rules.minimumPieces.a6;

  const inBag = items.find((item) => item.kind === 'poster' && item.design === product.slug && item.size === size);
  const full = inBag?.kind === 'poster' && inBag.quantity >= MOST_OF_ONE;
  const shortA6 = countA6(items, walls) > 0 ? least - countA6(items, walls) : 0;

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
          <Crumbs trail={trail} />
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
                {shortA6 > 0 && ` ${shortA6} more A6 to go, any design.`}
                {full && ' That is the most of one poster we take online.'}
              </>
            )}
            {!added && size === 'a6' && `A6 posters start at ${least} pieces. Mix any designs.${rules.offers.a6.free > 0 ? ` Take ${rules.offers.a6.of} and ${rules.offers.a6.free} are free.` : ''}`}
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
              {sentence(product.description)} {collection && `From our ${collection.name} collection.`} Code {product.sku}.
            </p>
          </details>
          <details>
            <summary>Size and print</summary>
            <ul>
              {product.sizes.map((option) => (
                <li key={option}>
                  {POSTER_LABEL[option]} is {formatSizeCm(FINISHED[option])}, or {formatSizeInches(FINISHED[option])}
                  {product.enlarged?.includes(option) && ', larger than the original design, so a little softer up close'}
                </li>
              ))}
              <li>These are the true paper sizes, so the poster fits a normal {product.sizes.map((option) => POSTER_LABEL[option]).join(' or ')} frame</li>
              <li>{PAPER}</li>
              <li>{FINISH}</li>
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
          <OfferDetails rules={rules} />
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
