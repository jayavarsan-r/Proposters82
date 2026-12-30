import { Link } from 'react-router';
import { CardPrint, StripPrint } from '~/components/photo-print';
import { PrintGrid } from '~/components/print-grid';
import { RealSizes } from '~/components/real-sizes';
import { StarWall } from '~/components/star-wall';
import { ThemeTiles, toThemes } from '~/components/theme-tiles';
import { biggestFirst, WallCards } from '~/components/wall-cards';
import { shopData } from '~/data/index.server';
import { visibleCollections } from '~/domain/catalogue';
import { formatRupees } from '~/domain/money';
import { findSiteUrl, pageMeta } from '~/lib/page-meta';
import type { Route } from './+types/home';
import styles from './home.module.css';

const SHOWN = 8;

export async function loader() {
  const [walls, products, collections, rules, stall] = await Promise.all([
    shopData.walls(),
    shopData.products(),
    shopData.collections(),
    shopData.rules(),
    shopData.stall(),
  ]);
  const wall = walls[0];
  const shown = visibleCollections(collections, products);
  const star = shown.find((collection) => collection.star);
  if (!wall || !star?.star) throw new Error('The home page needs a wall and a star');
  const starPosters = products.filter((product) => product.collections.includes(star.slug));
  const bigWalls = biggestFirst(walls).slice(0, 3);
  const themes = toThemes(shown, products);
  const pick = (slugs: readonly string[]) =>
    slugs.flatMap((slug) => products.find((product) => product.slug === slug) ?? []);
  return {
    star: { slug: star.slug, name: star.name, ...star.star, count: starPosters.length },
    starPosters: starPosters.slice(0, 4),
    themes,
    // Nothing the page already shows higher up
    first: products
      .filter(({ collections, image }) => !collections.includes(star.slug) && !themes.some(({ cover }) => cover === image))
      .slice(0, SHOWN),
    total: products.length,
    wall,
    bigWalls,
    bigWallPrints: products.filter(({ slug }) => bigWalls.some((big) => big.defaultDesigns.includes(slug))),
    layoutCount: walls.length,
    sizeSamples: {
      a3: pick(['smoke'])[0]?.image ?? '',
      a4: pick(['virat-kohli-amber'])[0]?.image ?? '',
      a6: pick(['winter-is-coming'])[0]?.image ?? '',
    },
    photos: pick(['mirror-photo-mono', 'bicycle-ride', 'mirror-photo', 'meiyazhagan']).map(({ image }) => image),
    rules,
    stall,
  };
}

export const meta: Route.MetaFunction = ({ loaderData, matches }) =>
  pageMeta({
    title: 'Posters of the stars, teams and heroes you love',
    description:
      'Cinema, cricket, superhero, motorsport and anime posters in A3, A4 and A6, printed in Tamil Nadu. Order on WhatsApp.',
    image: loaderData?.wall.shareImage,
    siteUrl: findSiteUrl(matches),
  });

export default function Home({ loaderData }: Route.ComponentProps) {
  const { star, starPosters, themes, first, total, bigWalls, bigWallPrints, layoutCount, sizeSamples, photos, rules, stall } =
    loaderData;
  return (
    <main>
      <section className={styles.hero} aria-labelledby="hero-title">
        <div className={styles.stage}>
          <div className={styles.intro}>
            <h1 id="hero-title">Put your hero on the wall.</h1>
            <p>Film, cricket and superhero posters from{'\u00a0'}{formatRupees(rules.poster.a6)}.</p>
            <div className={styles.actions}>
              <Link to="/shop" className="button">
                Shop all posters
              </Link>
              <Link to="/wall" className="button button-quiet">
                Build your wall
              </Link>
            </div>
          </div>
          <Link to={`/collections/${star.slug}`} className={styles.heroWall}>
            <StarWall star={star} sizes="(min-width: 1024px) 88vw, 230vw" />
          </Link>
        </div>
      </section>

      <ul className={styles.promises} aria-label="How we work">
        <li>Printed in Tamil Nadu</li>
        <li>Order on WhatsApp, no login</li>
        <li>Pay by UPI after we confirm</li>
        <li>Free delivery from {formatRupees(rules.delivery.freeFrom)}</li>
      </ul>

      <section className="section" aria-labelledby="star-title">
        <div>
          <div className={styles.heading}>
            <h2 id="star-title">{star.name} posters</h2>
            <Link to={`/collections/${star.slug}`} className="text-link">
              See all {star.count}
            </Link>
          </div>
          <PrintGrid products={starPosters} prices={rules.poster} />
        </div>
      </section>

      <section className={styles.walls} aria-labelledby="walls-title">
        <div>
          <div className={styles.heading}>
            <h2 id="walls-title">Build your wall</h2>
            <Link to="/wall" className="text-link">
              All {layoutCount} layouts
            </Link>
          </div>
          <p>Pick a layout, then swap any poster or fill it with one theme. You see the size and price as you go.</p>
          <WallCards walls={bigWalls} products={bigWallPrints} rules={rules} />
        </div>
      </section>

      <section className="section" aria-labelledby="themes-title">
        <div>
          <div className={styles.heading}>
            <h2 id="themes-title">Shop by theme</h2>
            <Link to="/collections" className="text-link">
              All collections
            </Link>
          </div>
          <ThemeTiles themes={themes} />
        </div>
      </section>

      <section className={`section ${styles.next}`} aria-labelledby="prints-title">
        <div>
          <div className={styles.heading}>
            <h2 id="prints-title">More posters</h2>
            <Link to="/shop" className="text-link">
              See all {total}
            </Link>
          </div>
          <PrintGrid products={first} prices={rules.poster} />
        </div>
      </section>

      <RealSizes rules={rules} images={sizeSamples} photos={photos} />

      <section className={styles.photos} aria-labelledby="photos-title">
        <div className={styles.photoText}>
          <h2 id="photos-title">Your own photos</h2>
          <p>
            Polaroid-style prints from {formatRupees(rules.card)} each, photo strips for {formatRupees(rules.strip)}, or
            any photo as a poster.
          </p>
          <Link to="/customize" className="button button-quiet">
            Print your photos
          </Link>
        </div>
        <div className={styles.photoPrints} role="img" aria-label="Two Polaroid-style prints and a photo strip">
          <div className={styles.card}><CardPrint photo={photos[1] ?? ''} /></div>
          <div className={styles.strip}><StripPrint photos={photos} caption="Batch of 2026" /></div>
          <div className={styles.card}><CardPrint photo={photos[2] ?? ''} /></div>
        </div>
      </section>

      <section className="section" aria-labelledby="order-title">
        <div className={styles.order}>
          <h2 id="order-title">Order on WhatsApp</h2>
          <ol className={styles.steps}>
            <li>
              <h3>Fill your bag</h3>
              <p>No login needed.</p>
            </li>
            <li>
              <h3>Send the order</h3>
              <p>We open WhatsApp with the message already written.</p>
            </li>
            <li>
              <h3>Pay after we confirm</h3>
              <p>You get a UPI request with the final amount.</p>
            </li>
          </ol>
          <dl className={styles.facts}>
            <div>
              <dt>Delivery</dt>
              <dd>
                Tamil Nadu only for now. {formatRupees(rules.delivery.charge)}, free from{' '}
                {formatRupees(rules.delivery.freeFrom)}. Orders start at {formatRupees(rules.delivery.minimumOrder)}.
              </dd>
            </div>
            <div>
              <dt>Stall pickup</dt>
              <dd>
                Free, for an order of any size.{' '}
                {stall.address ?? 'We will add the address and opening hours before we open.'}
                {stall.hours && ` ${stall.hours}`}
              </dd>
            </div>
          </dl>
        </div>
      </section>
    </main>
  );
}
