import { Link } from 'react-router';
import { formatRupees } from '~/domain/money';
import { STAGE_LABEL } from '~/domain/order-stage';
import type { OrderRow as Row } from '~/owner/orders';
import styles from './order-row.module.css';

/** "5 min", "3 h", "2 days". `now` comes from the server, so that the page and the browser agree. */
export function ageOf(at: string, now: number): string {
  const minutes = Math.max(0, Math.floor((now - Date.parse(at)) / 60_000));
  if (minutes < 60) return `${minutes} min`;
  if (minutes < 60 * 48) return `${Math.floor(minutes / 60)} h`;
  return `${Math.floor(minutes / 1440)} days`;
}

/** What makes this order different from any other. */
const flagsOf = ({ quoteMissing, photoMissing, proofOpen, stage }: Row): string[] =>
  stage === 'cancelled' || stage === 'delivered' ? [] : [
    ...(photoMissing ? ['Photo missing'] : []),
    ...(quoteMissing ? ['Price missing'] : proofOpen ? ['Proof open'] : []),
  ];

interface OrderRowProps {
  order: Row;
  now: number;
  /** In a list of all orders. On the first screen the heading says it. */
  showStage?: boolean;
}

/** An order as one line, with a few of its posters to know it by sight. */
export function OrderRow({ order, now, showStage = false }: OrderRowProps) {
  const { reference, firstName, pieces, total, createdAt, pictures, handover, payment, stage, quoteMissing } = order;
  const flags = flagsOf(order);
  return (
    <li className={styles.row}>
      <Link to={`/admin/orders/${reference}`} prefetch="intent">
        <span className={styles.pictures} aria-hidden="true">
          {pictures.slice(0, 3).map((picture) => <img key={picture} src={picture} alt="" loading="lazy" width="210" height="297" />)}
          {pictures.length === 0 && <span className={styles.blank} />}
        </span>
        <span className={styles.about}>
          <strong>{reference}</strong>
          <span>
            {firstName}, {pieces === 0 ? 'a design request' : `${pieces} ${pieces === 1 ? 'print' : 'prints'}`}
            {handover === 'pickup' && ', stall pickup'}
          </span>
          {(showStage || flags.length > 0) && (
            <span className={styles.chips}>
              {showStage && <span data-stage={stage}>{STAGE_LABEL[stage]}</span>}
              {showStage && payment !== 'unpaid' && <span>{payment === 'paid' ? 'Paid' : 'Refunded'}</span>}
              {flags.map((flag) => <span key={flag} data-flag="">{flag}</span>)}
            </span>
          )}
        </span>
        <span className={styles.end}>
          <span>{quoteMissing && total === 0 ? 'No price' : formatRupees(total)}</span>
          <time dateTime={createdAt}>{ageOf(createdAt, now)}</time>
        </span>
      </Link>
    </li>
  );
}
