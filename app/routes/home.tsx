import { Link } from 'react-router';
import { HangLine } from '~/components/hang-line';
import { CardPrint, StripPrint } from '~/components/photo-print';
import { PrintGrid } from '~/components/print-grid';
import { RealSizes } from '~/components/real-sizes';
import { WallScene } from '~/components/wall-scene';
import { shopData } from '~/data/index.server';
import { visibleCollections } from '~/domain/catalogue';
import { formatRupees } from '~/domain/money';
import { priceWall } from '~/domain/pricing';
import { POSTER_LABEL } from '~/domain/sizes';
import { formatSizeCm } from '~/domain/units';
import { countSizes, layoutWall, slotSizes } from '~/domain/walls';
import { findSiteUrl, pageMeta } from '~/lib/page-meta';
import type { Route } from './+types/home';
import styles from './home.module.css';

/** The posters along the top. Two together hang one above the other, which suits A6. */
const HANGING = [
  ['white-shirt'],
  ['joker', 'f1-last-light'],
  ['virat-kohli-the-run-machine'],
  ['with-great-responsibility'],
  ['gods-plan', 'loki-yellow'],
  ['your-only-limit-is-you'],
  ['dhanush'],
  ['discipline'],
  ['straw-hat', 'ducati-panigale-v4'],
  ['cr7'],
  ['thor-lightning'],
];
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
  if (!wall) throw new Error('The home page needs at least one published wall');
  const pick = (slugs: readonly string[]) =>
    slugs.flatMap((slug) => products.find((product) => product.slug === slug) ?? []);
  return {
    hanging: HANGING.map(pick).filter((group) => group.length > 0),
    first: products.slice(0, SHOWN),
    total: products.length,
    themes: visibleCollections(collections, products).map((collection) => {
      const inside = products.filter((product) => product.collection === collection.slug);
      return { ...collection, count: inside.length, samples: inside.slice(0, 4).map(({ imageSmall }) => imageSmall) };
    }),
    wall,
    wallPrints: pick(wall.defaultDesigns),
    wallPrice: priceWall(wall, slotSizes(wall), rules).total,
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
    title: 'Posters for every kind of fan',
    description:
      'Cinema, cricket, superhero, motorsport and anime posters in A3, A4 and A6, printed in Tamil Nadu. Order on WhatsApp.',
    image: loaderData?.wall.shareImage,
    siteUrl: findSiteUrl(matches),
  });

export default function Home({ loaderData }: Route.ComponentProps) {
  const { hanging, first, total, themes, wall, wallPrints, wallPrice, sizeSamples, photos, rules, stall } = loaderData;
  return (
    <main>
      <section className={styles.hero} aria-labelledby="hero-title">
        <div className={styles.intro}>
          <h1 id="hero-title">Posters for every kind of fan.</h1>
          <div>
            <p>
              Printed in Tamil Nadu.{' '}
              {(['a3', 'a4', 'a6'] as const)
                .map((size) => `${POSTER_LABEL[size]}\u00a0${formatRupees(rules.poster[size])}`)
                .join(', ')}
              .
            </p>
            <Link to="/shop" className="button">
              Shop all posters
            </Link>
          </div>
        </div>
        <HangLine groups={hanging} />
      </section>

      <section className="section" aria-labelledby="themes-title">
        <div>
          <h2 id="themes-title" className="visually-hidden">
            Themes
          </h2>
          <ul className={styles.themes}>
            {themes.map(({ slug, name, count, samples }) => (
              <li key={slug}>
                <Link to={`/collections/${slug}`}>
                  <span className={styles.name}>{name}</span>
                  <span className={styles.count}>{count}</span>
                  <span className={styles.samples} aria-hidden="true">
                    {samples.map((image) => (
                      <img key={image} src={image} alt="" loading="lazy" width="210" height="297" />
                    ))}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className={`section ${styles.prints}`} aria-labelledby="prints-title">
        <div>
          <div className={styles.heading}>
            <h2 id="prints-title">From the shop</h2>
            <Link to="/shop" className="text-link">
              See all {total}
            </Link>
          </div>
          <PrintGrid products={first} prices={rules.poster} />
        </div>
      </section>

      <section className={styles.wall} aria-labelledby="wall-title">
        <WallScene wall={wall} prints={wallPrints} />
        <div>
          <h2 id="wall-title">See the whole wall before you buy it</h2>
          <p>
            {wall.name}: {countSizes(slotSizes(wall))}, {formatSizeCm(layoutWall(wall.rows, wall.defaultGap).size)},{' '}
            {formatRupees(wallPrice)}. Drawn to scale above a 90 cm desk. Swap any poster and set the gap.
          </p>
          <Link to={`/wall/${wall.slug}`} className="button button-quiet">
            Try this wall
          </Link>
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
