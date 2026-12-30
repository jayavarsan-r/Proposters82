import type { ReactNode } from 'react';
import { formatRupees } from '~/domain/money';
import type { ShopRules } from '~/domain/pricing';
import { FINISHED } from '~/domain/sizes';
import { formatSizeCm, type Size } from '~/domain/units';
import { PHONE, SAMPLE_PHOTOS, samplePicture } from '~/lib/photos';
import { CardPrint, StripPrint } from './photo-print';
import styles from './real-sizes.module.css';

interface RealSizesProps {
  rules: ShopRules;
  images: { a3: string; a4: string; a6: string };
}

/** All prints on one line. The phone stands beside the photo prints, which are as small as it is. */
export function RealSizes({ rules, images }: RealSizesProps) {
  const { minimumPieces: least } = rules;
  const items: { name: string; size: Size; price: string; rule: string; picture: ReactNode }[] = [
    { name: 'A3', size: FINISHED.a3, price: formatRupees(rules.poster.a3), rule: 'Any quantity', picture: <img src={images.a3} alt="" loading="lazy" /> },
    { name: 'A4', size: FINISHED.a4, price: formatRupees(rules.poster.a4), rule: 'Any quantity', picture: <img src={images.a4} alt="" loading="lazy" /> },
    { name: 'A6', size: FINISHED.a6, price: formatRupees(rules.poster.a6), rule: `${least.a6} or more`, picture: <img src={images.a6} alt="" loading="lazy" /> },
    { name: 'Photo strip', size: FINISHED.stripWide, price: formatRupees(rules.strip), rule: `${least.strip} or more`, picture: <StripPrint pictures={SAMPLE_PHOTOS.slice(0, 4).map(({ small }) => samplePicture(small))} borders={rules.stripBorders} /> },
    { name: 'Polaroid-style', size: FINISHED.card, price: formatRupees(rules.card), rule: `${least.card} or more`, picture: <CardPrint picture={samplePicture(SAMPLE_PHOTOS[1]!.small)} /> },
  ];
  const width = (size: Size) => ({ flexGrow: size.width, flexBasis: 0 });
  return (
    <section className="section" aria-labelledby="sizes-title">
      <div>
        <h2 id="sizes-title">Every size, side by side</h2>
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
