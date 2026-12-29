import type { CSSProperties } from 'react';
import { Link } from 'react-router';
import { CardPrint, StripPrint } from '~/components/photo-print';
import { RealSizes } from '~/components/real-sizes';
import { WallBuyRow } from '~/components/wall-buy-row';
import { WallEditor } from '~/components/wall-editor';
import { shopData } from '~/data/index.server';
import { formatRupees } from '~/domain/money';
import { priceWall } from '~/domain/pricing';
import { slotSizes } from '~/domain/walls';
import { startingWall, wallLink } from '~/lib/wall-link';
import type { Route } from './+types/home';
import styles from './home.module.css';

const NEW_PRINTS = ['zha', 'marina-545', 'mayil', 'summa', 'davara', 'kurinji', 'polaam', 'vaazhai'];

export async function loader() {
  const [walls, products, rules, stall] = await Promise.all([
    shopData.walls(),
    shopData.products(),
    shopData.rules(),
    shopData.stall(),
  ]);
  const wall = walls[0];
  if (!wall) throw new Error('The home page needs at least one published wall');
  return { wall, price: priceWall(wall, slotSizes(wall), rules).total, products, rules, stall };
}

export const meta: Route.MetaFunction = () => [
  { title: 'Pro Posters | Poster walls that fit, printed in Tamil Nadu' },
  {
    name: 'description',
    content:
      'Open a ready poster wall, swap any print, see if it fits above your desk, and order on WhatsApp. Original designs, printed in Tamil Nadu.',
  },
];

export default function Home({ loaderData }: Route.ComponentProps) {
  const { wall, price, products, rules, stall } = loaderData;
  const newPrints = NEW_PRINTS.flatMap((slug) => products.find((product) => product.slug === slug) ?? []);
  const image = (slug: string) => products.find((product) => product.slug === slug)?.image ?? '';

  return (
    <main>
      <WallEditor
        wall={wall}
        prices={rules.poster}
        products={products}
        initial={startingWall(wall)}
        heading={
          <>
            Swap a print. <br />
            See it fit.
          </>
        }
        lead={`This is ${wall.name}: one A3 and two A4 prints, drawn to scale above a 90 cm desk.`}
      >
        {(now) => (
          <>
            <WallBuyRow price={price}>
              <Link className="tape-button" to={wallLink(wall.slug, now)}>
                Build this wall
              </Link>
            </WallBuyRow>
            <Link to="/shop" className={`text-link ${styles.shopAll}`}>
              Shop all prints
            </Link>
          </>
        )}
      </WallEditor>

      <section className={`section ${styles.prints}`} aria-labelledby="prints-title">
        <div className={styles.heading}>
          <h2 id="prints-title">New prints</h2>
          <Link to="/shop" className="text-link">
            See all {products.length} prints
          </Link>
        </div>
        <ul className={styles.grid}>
          {newPrints.map((product) => (
            <li key={product.slug}>
              <Link to={`/product/${product.slug}`}>
                <img src={product.image} alt={product.description} loading="lazy" width="210" height="297" />
                <span className={styles.title}>
                  {product.title} {product.titleTamil && <span lang="ta">{product.titleTamil}</span>}
                </span>
                <span>
                  A4 {formatRupees(rules.poster.a4)}, A3 {formatRupees(rules.poster.a3)}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <RealSizes rules={rules} images={{ a3: image('sikku'), a4: image('zha'), a6: image('kurinji') }} />

      <section className={`section ${styles.photos}`} aria-labelledby="photos-title">
        <div className={styles.photosInner}>
          <div className={styles.photosText}>
            <h2 id="photos-title">Your photos, on paper</h2>
            <p>
              Polaroid-style prints from {formatRupees(rules.card)} each. Strips with four photos and a
              caption for {formatRupees(rules.strip)} each. Or any photo as an A3, A4 or A6 poster.
            </p>
            <Link to="/customize" className={styles.photosButton}>
              Print your photos
            </Link>
          </div>
          <div className={styles.pinned} role="img" aria-label="Two Polaroid-style prints and a photo strip taped to the wall">
            {(['cat', 'beach'] as const).map((photo, index) => (
              <div key={photo} className={styles.card} style={{ '--tilt': `${index ? 3 : -4}deg` } as CSSProperties}>
                <CardPrint photo={photo} />
              </div>
            ))}
            <div className={styles.strip}>
              <StripPrint photos={['friends', 'portrait', 'beach', 'cat']} caption="Batch of 2026" />
            </div>
          </div>
        </div>
      </section>

      <section className={`section ${styles.order}`} aria-labelledby="order-title">
        <div>
          <h2 id="order-title">Order on WhatsApp</h2>
          <ol className={styles.steps}>
            <li>
              <h3>Fill your bag</h3>
              <p>A single print, a ready wall or your own photos. No login.</p>
            </li>
            <li>
              <h3>Send the order</h3>
              <p>We save it and open WhatsApp with the message already written.</p>
            </li>
            <li>
              <h3>Pay after we confirm</h3>
              <p>We check your order, then send a UPI request with the final amount.</p>
            </li>
            <li>
              <h3>Hang it up</h3>
              <p>Every wall comes with a numbered guide that shows where each print goes.</p>
            </li>
          </ol>
        </div>
      </section>

      <section className="section" aria-labelledby="stall-title">
        <div className={styles.collect}>
          <div>
            <h2 id="stall-title">Pick up at our stall</h2>
            <p>Pickup is free, for an order of any size.</p>
            {stall.address ? (
              <address>
                {stall.address}
                {stall.hours && <><br />{stall.hours}</>}
              </address>
            ) : (
              <p className={styles.pending}>We will add the address and opening hours before we open.</p>
            )}
          </div>
          <div>
            <h2>Or get it delivered</h2>
            <dl className={styles.facts}>
              <div><dt>Where</dt><dd>Tamil Nadu only, for now</dd></div>
              <div><dt>Delivery</dt><dd>{formatRupees(rules.delivery.charge)}</dd></div>
              <div><dt>Free from</dt><dd>{formatRupees(rules.delivery.freeFrom)}</dd></div>
              <div><dt>Smallest order</dt><dd>{formatRupees(rules.delivery.minimumOrder)}</dd></div>
            </dl>
          </div>
        </div>
      </section>
    </main>
  );
}
