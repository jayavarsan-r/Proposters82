import { data, Form } from 'react-router';
import { z } from 'zod';
import { formatRupees } from '~/domain/money';
import { ORDER_STAGES, STAGE_LABEL } from '~/domain/order-stage';
import { requireOwner } from '~/owner/session.server';
import type { Route } from './+types/admin._index';
import styles from './admin.module.css';

const ordersSchema = z.array(
  z.object({
    reference: z.string(),
    stage: z.enum(ORDER_STAGES),
    handover: z.enum(['delivery', 'pickup']),
    firstName: z.string(),
    total: z.int(),
    quoteNeeded: z.boolean(),
    photos: z.enum(['none', 'uploaded', 'whatsapp']),
    createdAt: z.string(),
  }),
);

export async function loader({ request }: Route.LoaderArgs) {
  const { supabase, token, headers } = await requireOwner(request);
  const orders = ordersSchema.parse(await supabase.asOwner(token, 'newest_orders'));
  return data({ orders }, { headers });
}

const when = new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Kolkata' });

/** Enough to see that orders arrive. The real portal is Stage 7. */
export default function AdminHome({ loaderData: { orders } }: Route.ComponentProps) {
  return (
    <>
      <div className={styles.top}>
        <h1>Newest orders</h1>
        <Form method="post" action="/admin/sign-out">
          <button type="submit" className="button button-quiet">Sign out</button>
        </Form>
      </div>
      {orders.length === 0 ? (
        <p className={styles.lead}>No orders yet. They show here as soon as a customer saves one.</p>
      ) : (
        <ul className={styles.orders}>
          {orders.map(({ reference, stage, handover, firstName, total, quoteNeeded, photos, createdAt }) => (
            <li key={reference}>
              <h2>{reference}</h2>
              <p>
                {quoteNeeded ? (total > 0 ? `${formatRupees(total)} + quote` : 'Quote needed') : formatRupees(total)}
              </p>
              <p>
                {firstName}, {handover === 'delivery' ? 'delivery' : 'stall pickup'}
                {photos === 'uploaded' && ', with photos'}
                {photos === 'whatsapp' && ', photos come on WhatsApp'}
              </p>
              <p><time dateTime={createdAt}>{when.format(new Date(createdAt))}</time></p>
              <p className={styles.stage}>{STAGE_LABEL[stage]}</p>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
