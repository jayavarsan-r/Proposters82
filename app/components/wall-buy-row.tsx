import type { ReactNode } from 'react';
import { formatRupees, type Paise } from '~/domain/money';
import styles from './wall-buy-row.module.css';

export function WallBuyRow({ price, children }: { price: Paise; children: ReactNode }) {
  return (
    <div className={styles.row}>
      <p>{formatRupees(price)}</p>
      {children}
    </div>
  );
}
