import type { Product } from '~/domain/catalogue';
import { FINISHED, type PosterSize } from '~/domain/sizes';
import { formatSizeCm } from '~/domain/units';
import { Tape } from './tape';
import styles from './size-scene.module.css';

/** A common phone, 7.2 × 15 cm. Most people are holding one while they read this. */
const PHONE = { width: 72, height: 150 };

/**
 * One print beside a phone at the same scale. The print always fills the space, so the artwork
 * stays easy to see. The phone changes size instead, and that shows how big the print is.
 */
export function SizeScene({ product, size }: { product: Product; size: PosterSize }) {
  const paper = { width: FINISHED[size].width / 100, height: FINISHED[size].height / 100 };
  const space = paper.width * 0.09;
  const top = paper.height * 0.035;
  const height = Math.max(paper.height, PHONE.height) + top;
  const width = paper.width + space + PHONE.width;
  const printTop = height - paper.height;
  const phoneTop = height - PHONE.height;
  return (
    <figure className={styles.scene}>
      <svg
        viewBox={`0 0 ${width} ${height}`}
        role="img"
        aria-label={`${product.description}. Shown in ${formatSizeCm(FINISHED[size])}, beside a phone.`}
      >
        <image href={product.image} x="0" y={printTop} width={paper.width} height={paper.height} className={styles.print} />
        <Tape x={paper.width / 2} y={printTop} width={paper.width * 0.32} height={top * 1.7} tilt={-2} />
        <g transform={`translate(${paper.width + space} ${phoneTop})`}>
          <rect width={PHONE.width} height={PHONE.height} rx="10" fill="var(--shade)" />
          <rect x={PHONE.width / 2 - 11} y="5" width="22" height="5" rx="2.5" fill="var(--wall)" />
        </g>
      </svg>
      <figcaption>
        <strong>{formatSizeCm(FINISHED[size])}</strong>
        <span>drawn to scale beside a phone</span>
      </figcaption>
    </figure>
  );
}
