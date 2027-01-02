import { useRef, useState, type ReactNode } from 'react';
import { formatRupees } from '~/domain/money';
import { pricedSingly, type ShopRules } from '~/domain/pricing';
import { countSheets, GUIDE, kindOf, partsOf, pictureName, sheetsText, type ShopSet } from '~/domain/sets';
import { FINISHED, POSTER_LABEL, POSTER_SIZES } from '~/domain/sizes';
import { formatSizeCm, formatSizeInches } from '~/domain/units';
import type { Crumb } from '~/lib/page-meta';
import { FINISH, PAPER } from '~/lib/shop-words';
import page from '~/routes/product.module.css';
import { Crumbs } from './crumbs';
import { FreeLine, OfferDetails } from './offers';
import { PhotoGallery, showPicture } from './photo-gallery';
import styles from './set-listing.module.css';

interface SetListingProps {
  /** Without a price only in the portal. */
  set: Omit<ShopSet, 'price'> & { price: ShopSet['price'] | null };
  rules: Pick<ShopRules, 'delivery' | 'poster' | 'offers'>;
  /** Right under the price: what comes free with it. */
  gifts?: ReactNode;
  /** Under that: what can be done with it. */
  children?: ReactNode;
  /** The list it is in. The portal has its own way back. */
  trail?: readonly Crumb[];
  /** The portal has no header that floats over the page. */
  portal?: boolean;
}

/** A split poster or a wall collection, on the same page as a single poster: its pictures to swipe, and all about it. */
export function SetListing({ set, rules, gifts, children, trail, portal = false }: SetListingProps) {
  const [at, setAt] = useState(0);
  const track = useRef<HTMLDivElement>(null);
  const { title, kind, category, description, price, sheets, sku } = set;
  const papers = POSTER_SIZES.filter((size) => sheets[size] > 0);
  const parts = partsOf(set);
  const singly = price === null ? null : pricedSingly({ sheets, price }, rules);
  const guide = set.pictures.findIndex(({ alt }) => alt.endsWith(`, ${GUIDE}`));
  const names = set.pictures.map(({ alt }) => pictureName(alt, title));

  return (
    <section className={`${page.product} ${portal ? styles.portal : styles.shop}`} aria-labelledby="set-title">
      <PhotoGallery
        label={`Pictures of ${title}`}
        className={styles.gallery!}
        track={track}
        at={at}
        onShow={setAt}
        pictures={set.pictures.map(({ alt, medium, large, small }, index) => ({
          // Two pictures on a wall are told apart by a number
          name: names.filter((name) => name === names[index]).length > 1 ? `${names[index]} ${names.slice(0, index + 1).filter((name) => name === names[index]).length}` : names[index]!,
          about: '',
          picture: (
            <a href={large} target="_blank" rel="noreferrer" className={styles.whole} title="Open it large">
              <img src={medium} srcSet={`${medium} 800w, ${large} 1600w`} sizes="(min-width: 768px) 55vw, 100vw" alt={alt} {...(index === 0 ? { fetchPriority: 'high' as const } : { loading: 'lazy' as const })} />
            </a>
          ),
          thumb: <img src={small} alt="" />,
        }))}
      />

      <div className={`${page.buy} ${styles.buy}`}>
        <div className={page.about}>
          {trail && <Crumbs trail={trail} />}
          <p className={styles.kind}>{category}, {kindOf(set).toLowerCase()}</p>
          <h1 id="set-title">{title}</h1>
          <p className={page.price}>
            {singly !== null && <><span className="visually-hidden">Instead of </span><s>{formatRupees(singly)}</s> </>}
            {price === null ? 'No price yet' : formatRupees(price)}
          </p>
          {singly !== null && <p className={styles.worth}>You save {formatRupees(singly - price!)}. {countSheets(set)} single posters of these sizes cost {formatRupees(singly)}.</p>}
          {/* On the first screen of a phone, where the gifts below are not */}
          {gifts && price !== null && <FreeLine price={price} rules={rules} className={styles.brief} />}
        </div>
        {gifts}

        <div>
          <h2 className={styles.label}>What you get</h2>
          <ul className={styles.papers}>
            {papers.map((size) => (
              <li key={size}>
                <strong>{sheets[size]} × {POSTER_LABEL[size]}</strong>
                <span>{formatSizeCm(FINISHED[size])} each</span>
              </li>
            ))}
            <li>
              <strong>On the wall</strong>
              <span>{formatSizeCm(set)}</span>
            </li>
          </ul>
        </div>
        {children}

        <div className={page.details}>
          <details open>
            <summary>{kind === 'split' ? 'About this split poster' : 'About this collection'}</summary>
            <p>{description} Code {sku}.</p>
          </details>
          <details open>
            <summary>What is in the set</summary>
            <ul>
              {parts ? (
                <>
                  <li>One centre picture on {parts.centre.sheets} {POSTER_LABEL[parts.centre.size]} sheets</li>
                  {POSTER_SIZES.filter((size) => parts.around[size] > 0).map((size) => (
                    <li key={size}>{parts.around[size]} {POSTER_LABEL[size]} {parts.around[size] === 1 ? 'poster' : 'posters'} around it</li>
                  ))}
                </>
              ) : kind === 'split' ? (
                <li>One picture on {sheetsText(set).replace(/ prints?$/, '')} sheets</li>
              ) : (
                <li>{countSheets(set)} different posters: {sheetsText(set).replace(/ prints?$/, '')}</li>
              )}
              <li>{formatSizeCm(set)} on the wall, all together</li>
            </ul>
          </details>
          <details open>
            <summary>How to place it</summary>
            <ol>
              <li>Lay all sheets on the floor first, as in the picture with the numbers.</li>
              {kind === 'split' ? (
                <>
                  <li>Hang sheet 1 first. Then go from left to right, and from top to bottom.</li>
                  <li>Put the edges together, or leave the same gap everywhere, up to 5 mm.</li>
                </>
              ) : parts ? (
                <>
                  <li>Hang the centre picture first. Then add the posters around it, from the inside out.</li>
                  <li>Leave 25 mm around the centre picture, and 15 to 30 mm between the other posters.</li>
                </>
              ) : (
                <>
                  <li>Hang posters 1 and 2 first. Then work outwards, and measure each place from the left and from the top.</li>
                  <li>Leave 25 mm between the posters. The picture with the numbers gives the exact place of each.</li>
                </>
              )}
              <li>Use removable tape or putty behind all four corners. Test it on a hidden spot of the wall first.</li>
            </ol>
            {guide >= 0 && (
              <button type="button" className={styles.guide} onClick={() => { showPicture(track.current!, guide); track.current!.scrollIntoView({ block: 'nearest' }); }}>
                Show the picture with the numbers
              </button>
            )}
          </details>
          <details>
            <summary>Size and print</summary>
            <ul>
              {papers.map((size) => <li key={size}>{POSTER_LABEL[size]} is {formatSizeCm(FINISHED[size])}, or {formatSizeInches(FINISHED[size])}</li>)}
              <li>{PAPER}</li>
              <li>{FINISH}</li>
              <li>Square corners, no border added, frames not included</li>
              <li>Printed in Tamil Nadu after you order</li>
            </ul>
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
