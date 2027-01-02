import { Link } from 'react-router';
import { biggest, CollectionTiles, toTiles } from '~/components/collection-tiles';
import { HERO_POSTERS, HeroWall, type HeroTheme } from '~/components/hero-wall';
import { NextIcon } from '~/components/icons';
import { OfferBoard } from '~/components/offers';
import { PackCard } from '~/components/pack-card';
import packStyles from '~/components/pack-card.module.css';
import { PhotoStudio } from '~/components/photo-studio';
import { PrintGrid } from '~/components/print-grid';
import { SetCard } from '~/components/set-card';
import { ShopFacts } from '~/components/shop-facts';
import { SizeTool } from '~/components/size-tool';
import { WallDemo } from '~/components/wall-demo';
import { WallSpotlight, type SpotlightWall } from '~/components/wall-spotlight';
import { TOOLS } from '~/data/guides';
import { shopData } from '~/data/index.server';
import { giftPosters, sizeSamples, toolPosters } from '~/data/tool-posters';
import { hangs, isListed, visibleCollections } from '~/domain/catalogue';
import { formatRupees } from '~/domain/money';
import { toCard, wallPicture, type ShopSet } from '~/domain/sets';
import type { PosterSize } from '~/domain/sizes';
import { isSplit } from '~/lib/packs';
import { findSiteUrl, pageMeta } from '~/lib/page-meta';
import { sentence } from '~/lib/page-words';
import { shopFacts } from '~/lib/structured-data';
import type { Route } from './+types/home';
import styles from './home.module.css';

/** In public/, 512 × 512. */
const LOGO = '/logo-512.png';
/** The wall collections in the spotlight, one after another, and the ones in the row below it. */
const SPOTLIGHT = [
  'virat-the-run-machine-wall', 'vijay-thalapathy-mass-wall', 'spider-man-web-of-heroes-wall', 'dhoni-captain-cool-wall',
  'one-piece-straw-hat-wall', 'kollywood-icons-star-wall', 'formula-1-lights-out-wall', 'joker-chaos-wall',
];
const MORE_WALLS = [
  'ronaldo-cr7-wall', 'leading-ladies-silver-screen-wall', 'avengers-assemble-wall', 'jujutsu-kaisen-cursed-energy-wall', 'tamil-comedy-meme-wall', 'skyline-gt-r-nissan-wall',
];
/** The themes the hall goes through, one after another. Each needs HERO_POSTERS upright posters. */
const HERO_THEMES = ['vijay', 'avengers', 'cinema', 'cricket', 'dhoni-kohli', 'spider-man', 'anime'];
const NEW_PRINTS = [
  'one-piece-the-crew', 'porsche-gt3', 'virat-18-back', 'five-faces',
  'satoru-gojo', 'ronaldo-7', 'captain-america-newsprint', 'naruto-nine-tails',
];
/** The live wall on this page. The first ones hang there at the start. */
const DEMO_WALL: readonly (readonly [string, PosterSize])[] = [
  ['spider-man-red', 'a4'], ['smoke', 'a3'], ['virat-kohli-amber', 'a4'], ['zoro-red-sun', 'a3'],
  ['porsche-racing', 'a4'], ['gojo-ink', 'a4'], ['isai', 'a4'], ['joker', 'a6'], ['cr7', 'a6'], ['winter-is-coming', 'a6'],
  ['loki-yellow', 'a6'], ['hulk', 'a6'], ['worthy', 'a6'], ['heart-hands', 'a3'], ['tanjiro', 'a4'],
];
const FACT_A6 = ['joker', 'hulk', 'winter-is-coming'];

export async function loader() {
  const [walls, sets, all, collections, rules, stall, whatsapp] = await Promise.all([
    shopData.walls(),
    shopData.sets(),
    shopData.products(),
    shopData.collections(),
    shopData.rules(),
    shopData.stall(),
    shopData.whatsappNumber(),
  ]);
  const products = all.filter(isListed);
  const shown = visibleCollections(collections, products);
  const pick = (slugs: readonly string[]) =>
    slugs.flatMap((slug) => products.find((product) => product.slug === slug) ?? []);
  const heroThemes = HERO_THEMES.flatMap((wanted): HeroTheme[] => {
    const collection = shown.find(({ slug }) => slug === wanted);
    const inside = products.filter((product) => product.collections.includes(wanted));
    // Only posters of which this is the main collection, so no poster comes back in the next theme
    const posters = inside.filter((product) => hangs(product) && product.collections[0] === wanted).slice(0, HERO_POSTERS);
    if (!collection || posters.length < HERO_POSTERS) return [];
    const { slug, name } = collection;
    return [{ slug, name, count: inside.length, posters: posters.map((product) => ({ slug: product.slug, image: product.imageSmall })) }];
  });
  if (heroThemes.length === 0) throw new Error('The home page needs a collection with enough posters');
  // One pack of each theme, so the row shows the range
  const packs = walls.filter((wall) => wall.pack && !isSplit(wall, all));
  const firstPacks = packs.filter((pack, at) => packs.findIndex(({ theme }) => theme === pack.theme) === at).slice(0, 4);
  // The wanted ones that are in the shop. Without them one of each theme, so the top of the page is never empty
  const wallSets = sets.filter(({ kind }) => kind === 'collection');
  const pickSets = (slugs: readonly string[], taken: readonly ShopSet[]) => {
    const wanted = slugs.flatMap((slug) => wallSets.find((set) => set.slug === slug) ?? []);
    const left = wallSets.filter((set) => !taken.includes(set));
    return wanted.length > 0 ? wanted : left.filter((set, at) => left.findIndex(({ category }) => category === set.category) === at).slice(0, slugs.length);
  };
  const spotlight = pickSets(SPOTLIGHT, []);
  return {
    heroThemes,
    spotlight: spotlight.map((set): SpotlightWall => {
      const { slug, kind, title, sheets, width, height, price } = set;
      return { slug, kind, title, sheets, width, height, price, picture: wallPicture(set) };
    }),
    sets: pickSets(MORE_WALLS, spotlight).map(toCard),
    setCount: wallSets.length,
    setsFrom: Math.min(...wallSets.map(({ price }) => price)),
    packs: firstPacks,
    packPrints: all.filter(({ slug }) => firstPacks.some(({ defaultDesigns }) => defaultDesigns.includes(slug))),
    packCount: packs.length,
    tiles: biggest(toTiles(shown, products)),
    demo: DEMO_WALL.flatMap(([slug, size]) =>
      pick([slug]).map(({ title, image, imageSmall, prices }) => ({ product: { slug, title, image, imageSmall, ...(prices && { prices }) }, size })),
    ),
    fresh: pick(NEW_PRINTS),
    factPrints: giftPosters(products),
    factA6: pick(FACT_A6).map(({ imageSmall }) => imageSmall),
    total: products.length,
    shareImage: walls[0]?.shareImage,
    sizeTool: { posters: toolPosters(products), samples: sizeSamples(products) },
    rules,
    stall,
    whatsapp,
  };
}

export const meta: Route.MetaFunction = ({ loaderData, matches }) =>
  pageMeta({
    title: 'Buy wall posters online, printed in Tamil Nadu',
    description: `${loaderData?.total.toLocaleString('en-IN')} posters from ${formatRupees(loaderData?.rules.poster.a6 ?? 0)}: Tamil movies, cricket, anime, Formula 1, superheroes and more in A3, A4 and A6. Split posters, wall sets and your own photos. Order on WhatsApp.`,
    image: loaderData?.shareImage,
    siteUrl: findSiteUrl(matches),
    about: (siteUrl) => shopFacts(siteUrl, { whatsapp: loaderData?.whatsapp ?? null, paths: { logo: LOGO } }),
  });

export default function Home({ loaderData }: Route.ComponentProps) {
  const { heroThemes, spotlight, sets, setCount, setsFrom, packs, packPrints, packCount, tiles, demo, fresh, factPrints, factA6, total, sizeTool, rules, stall } = loaderData;
  return (
    <main>
      {spotlight.length > 0 && (
        <WallSpotlight walls={spotlight} rules={rules} count={setCount}>
          <h1 id="spotlight-title">Put your hero on the wall.</h1>
          <p>A whole wall of posters that belong together, at one price, with a guide to hang them.</p>
        </WallSpotlight>
      )}

      {sets.length > 0 && (
        <section className={`section ${styles.walls}`} aria-labelledby="sets-title">
          <div>
            <div className="heading">
              <h2 id="sets-title">Pick your wall</h2>
              <Link to="/sets" className="button button-quiet">
                All {setCount} collections
              </Link>
              <p>Cricket, Tamil cinema, superheroes, anime, cars and more, from {formatRupees(setsFrom)} for a whole wall.</p>
            </div>
            <div className={`${packStyles.cards} ${packStyles.rooms} ${packStyles.rail}`}>
              {sets.map((set) => <SetCard key={set.slug} set={set} rules={rules} />)}
            </div>
          </div>
        </section>
      )}

      <HeroWall themes={heroThemes}>
        <h2 id="hall-title">Or pick every poster yourself.</h2>
        <p>{total.toLocaleString('en-IN')} posters from {formatRupees(rules.poster.a6)}. Buy one, take a pack, or build a whole wall.</p>
        <div className={styles.actions}>
          <Link to="/shop" className="button">
            Shop all posters
          </Link>
          <a href="#build" className="button button-quiet">
            Build your wall
          </a>
        </div>
      </HeroWall>

      <div className={styles.build}>
        <WallDemo id="build" pool={demo} rules={rules}>
          <h2 id="build-title">Add a poster. The wall makes room.</h2>
          <p>Tap any poster below. Every one finds its place by itself, close to real size.</p>
        </WallDemo>
      </div>

      <ShopFacts total={total} rules={rules} posters={factPrints} prints={factA6} />

      <section id="offers" className={`panel ${styles.offers}`} aria-labelledby="free-title">
        <div className={styles.offersTop}>
          <h2 id="free-title">Hang more, get more <em>for free.</em></h2>
          <p>The gifts come by themselves with your order. We pick the surprises from our own posters, and you see them when you open the parcel.</p>
        </div>
        <OfferBoard rules={rules} posters={factPrints} />
      </section>

      <section className="section" aria-labelledby="packs-title">
        <div>
          <div className="heading">
            <h2 id="packs-title">Combo packs</h2>
            <Link to="/packs" className="button button-quiet">
              All {packCount} packs
            </Link>
            <p>A set that belongs together. Pick its size, add it with one tap, or change any poster in it.</p>
          </div>
          <div className={`${packStyles.cards} ${packStyles.rail}`}>
            {packs.map((pack) => (
              <PackCard key={pack.slug} pack={pack} products={packPrints} rules={rules} />
            ))}
          </div>
        </div>
      </section>

      <section className={`section ${styles.tight}`} aria-labelledby="collections-title">
        <div>
          <div className="heading">
            <h2 id="collections-title">Who is on your wall?</h2>
            <Link to="/collections" className="button button-quiet">
              All collections
            </Link>
          </div>
          <CollectionTiles tiles={tiles} />
        </div>
      </section>

      <section className="section" aria-labelledby="prints-title">
        <div>
          <div className="heading">
            <h2 id="prints-title">New prints</h2>
            <Link to="/shop" className="button button-quiet">
              See all {total}
            </Link>
          </div>
          <PrintGrid products={fresh} prices={rules.poster} />
        </div>
      </section>

      <section className={`section ${styles.tight}`} aria-labelledby="sizes-title">
        <div>
          <div className="heading">
            <h2 id="sizes-title">How big is it on your wall?</h2>
            <Link to="/guides" className="button button-quiet">
              Guides and tools
            </Link>
            <p>Pick a size, then try it over your desk, bed or sofa. Everything is drawn to scale.</p>
          </div>
          <SizeTool {...sizeTool} rules={rules} />
          <ul className={styles.tools} aria-label="More free tools">
            {TOOLS.filter(({ to }) => to !== '/tools/poster-size').map(({ to, name, about }) => (
              <li key={to}>
                <Link to={to}>
                  <strong>{name}</strong>
                  <span>{about}</span>
                  <NextIcon />
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <PhotoStudio rules={rules} />

      <section className="section" aria-labelledby="order-title">
        <div>
          <div className="heading">
            <h2 id="order-title">Order in three steps</h2>
          </div>
          <ol className={styles.steps}>
            <li>
              <h3>Fill your bag</h3>
              <p>No login needed.</p>
            </li>
            <li>
              <h3>Send it on WhatsApp</h3>
              <p>We open WhatsApp with the message already written.</p>
            </li>
            <li>
              <h3>Pay after we confirm</h3>
              <p>You get a UPI request with the final amount.</p>
            </li>
          </ol>
          <dl className={styles.delivery}>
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
                {stall.address ? sentence(stall.address) : 'We will add the address and opening hours before we open.'}
                {stall.hours && ` Open ${sentence(stall.hours)}`}
              </dd>
            </div>
          </dl>
        </div>
      </section>
    </main>
  );
}
