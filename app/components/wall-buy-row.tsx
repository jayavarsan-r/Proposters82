import type { ReactNode } from 'react';
import { formatRupees, type Paise } from '~/domain/money';
import styles from './wall-buy-row.module.css';

/** `price` is a sentence when there is no price yet: ₹0 would be wrong. */
export function WallBuyRow({ price, className = '', children }: { price: Paise | string; className?: string | undefined; children: ReactNode }) {
  return (
    <div className={`${styles.row} ${className}`}>
      <p data-words={typeof price === 'string' || undefined}>{typeof price === 'string' ? price : formatRupees(price)}</p>
      {children}
    </div>
  );
}
