import type { Product } from '~/domain/catalogue';
import { FINISHED, POSTER_LABEL, type PosterSize } from '~/domain/sizes';
import { formatSizeCm } from '~/domain/units';
import styles from './size-scene.module.css';

/** A common phone, 7.2 × 15 cm. Most people are holding one while they read this. */
const PHONE = { width: 72, height: 150 };
const GAP = 34;
const TALLEST = FINISHED.a3.height / 100;

/** The poster beside a phone, always at one scale, so an A6 looks as small as it really is. */
export function SizeScene({ product, size }: { product: Product; size: PosterSize }) {
  const paper = { width: FINISHED[size].width / 100, height: FINISHED[size].height / 100 };
  const width = FINISHED.a3.width / 100 + GAP + PHONE.width;
  const left = (width - paper.width - GAP - PHONE.width) / 2;
  const phone = { x: left + paper.width + GAP, y: TALLEST - PHONE.height };
  return (
    <figure className={styles.scene}>
      <svg viewBox={`0 0 ${width} ${TALLEST}`} aria-hidden="true">
        <image href={product.imageSmall} x={left} y={TALLEST - paper.height} {...paper} />
        <rect {...phone} {...PHONE} rx="10" fill="var(--ink)" />
        <rect x={phone.x + 3} y={phone.y + 3} width={PHONE.width - 6} height={PHONE.height - 6} rx="7.5" fill="var(--paper)" />
        <rect x={phone.x + PHONE.width / 2 - 9} y={phone.y + 8} width="18" height="5" rx="2.5" fill="var(--ink)" />
      </svg>
      <figcaption>
        {POSTER_LABEL[size]} is {formatSizeCm(FINISHED[size])}. Here it is beside a phone, to scale.
      </figcaption>
    </figure>
  );
}
