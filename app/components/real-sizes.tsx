import type { ReactNode } from 'react';
import { formatRupees } from '~/domain/money';
import type { ShopRules } from '~/domain/pricing';
import { FINISHED } from '~/domain/sizes';
import { formatSizeCm, mm, type Size } from '~/domain/units';
import { CardPrint, StripPrint } from './photo-print';
import styles from './real-sizes.module.css';

interface RealSizesProps {
  rules: ShopRules;
  images: { a3: string; a4: string; a6: string };
  /** At least four, for the photo strip. */
  photos: readonly string[];
}

/** A common phone, about 7.2 × 15 cm. Most people are holding one while they read this. */
const PHONE: Size = { width: mm(72), height: mm(150) };

export function RealSizes({ rules, images, photos }: RealSizesProps) {
  const { minimumPieces: least } = rules;
  const items: { name: string; size: Size; price: string; rule: string; picture: ReactNode }[] = [
    { name: 'A3', size: FINISHED.a3, price: formatRupees(rules.poster.a3), rule: 'Any quantity', picture: <img src={images.a3} alt="" loading="lazy" /> },
    { name: 'A4', size: FINISHED.a4, price: formatRupees(rules.poster.a4), rule: 'Any quantity', picture: <img src={images.a4} alt="" loading="lazy" /> },
    { name: 'A6', size: FINISHED.a6, price: formatRupees(rules.poster.a6), rule: `${least.a6} or more`, picture: <img src={images.a6} alt="" loading="lazy" /> },
    { name: 'Photo strip', size: FINISHED.stripWide, price: formatRupees(rules.strip), rule: `${least.strip} or more`, picture: <StripPrint photos={photos.slice(0, 4)} /> },
    { name: 'Polaroid-style', size: FINISHED.card, price: formatRupees(rules.card), rule: `${least.card} or more`, picture: <CardPrint photo={photos[0] ?? ''} /> },
  ];
  const width = (size: Size) => ({ flexGrow: size.width, flexBasis: 0 });
  return (
    <section className="section" aria-labelledby="sizes-title">
      <div>
        <h2 id="sizes-title">Sizes, next to your phone</h2>
        <div className={styles.lineup} aria-hidden="true">
          {items.slice(0, 3).map(({ name, size, picture }) => (
            <div key={name} style={width(size)}>{picture}</div>
          ))}
          <div style={{ ...width(PHONE), aspectRatio: `${PHONE.width} / ${PHONE.height}` }} className={styles.phone} />
          {items.slice(3).map(({ name, size, picture }) => (
            <div key={name} style={width(size)}>{picture}</div>
          ))}
        </div>
        <table className={styles.table}>
          <caption className="visually-hidden">Print sizes and prices</caption>
          <thead className="visually-hidden">
            <tr><th scope="col">Print</th><th scope="col">Size</th><th scope="col">Quantity</th><th scope="col">Price each</th></tr>
          </thead>
          <tbody>
            {items.map(({ name, size, price, rule }) => (
              <tr key={name}>
                <th scope="row">{name}</th>
                <td>{formatSizeCm(size)}</td>
                <td>{rule}</td>
                <td>{price}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
