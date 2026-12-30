import { useId } from 'react';
import { data, Form, Link, useNavigation } from 'react-router';
import { z } from 'zod';
import { Field } from '~/components/portal/act';
import { OrderRow } from '~/components/portal/order-row';
import styles from '~/components/portal/orders.module.css';
import { ORDER_STAGES, PAYMENT_LABEL, PAYMENTS, STAGE_LABEL, type OrderStage } from '~/domain/order-stage';
import { withAddresses } from '~/owner/order-lists.server';
import { orderRowSchema } from '~/owner/orders';
import { ask } from '~/owner/portal.server';
import { requireOwner } from '~/owner/session.server';
import type { Route } from './+types/admin.orders';

const PAGE = 30;
const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().catch(null);
/** What is in the address. Anything odd in it counts as not asked for. */
const askedSchema = z.object({
  q: z.string().trim().max(60).catch(''),
  stage: z.enum(ORDER_STAGES).nullable().catch(null),
  payment: z.enum(PAYMENTS).nullable().catch(null),
  from: day,
  to: day,
  skip: z.coerce.number().int().min(0).max(100_000).catch(0),
});

export async function loader({ request }: Route.LoaderArgs) {
  const owner = await requireOwner(request);
  const asked = askedSchema.parse(Object.fromEntries(new URL(request.url).searchParams));
  const { total, orders } = await ask(owner, z.object({ total: z.int(), orders: z.array(orderRowSchema) }), 'find_orders', {
    p_search: asked.q, p_stage: asked.stage, p_payment: asked.payment, p_from: asked.from, p_to: asked.to, p_skip: asked.skip,
  });
  return data({ asked, total, orders: withAddresses(orders, owner.supabase), now: Date.now() }, { headers: owner.headers });
}

export default function AdminOrders({ loaderData: { asked, total, orders, now } }: Route.ComponentProps) {
  const id = useId();
  const busy = useNavigation().state === 'loading';
  const { q, stage, payment, from, to, skip } = asked;
  const narrowed = Boolean(q || stage || payment || from || to);
  const page = (start: number, changes: { stage?: OrderStage | null } = {}) => {
    const query = new URLSearchParams(Object.entries({ q, stage, payment, from, to, ...changes }).flatMap(([name, value]) => (value ? [[name, value]] : [])));
    if (start > 0) query.set('skip', String(start));
    return `?${query}`;
  };
  return (
    <>
      <h1>Orders</h1>
      {/* A new form for a new address, so that the fields say what is shown */}
      <Form key={page(0)} method="get" role="search" className={styles.search}>
        <Field id={`${id}-q`} label="Reference or first name">
          {(field) => <input id={field} name="q" type="search" defaultValue={q} autoComplete="off" autoCapitalize="characters" enterKeyHint="search" />}
        </Field>
        <button type="submit" className="button">Find</button>
        {stage && <input type="hidden" name="stage" value={stage} />}
        <details open={Boolean(payment || from || to) || undefined}>
          <summary>Payment and days</summary>
          <div>
            <Field id={`${id}-payment`} label="Payment">
              {(field) => (
                <select id={field} name="payment" defaultValue={payment ?? ''}>
                  <option value="">Any</option>
                  {PAYMENTS.map((one) => <option key={one} value={one}>{PAYMENT_LABEL[one]}</option>)}
                </select>
              )}
            </Field>
            <Field id={`${id}-from`} label="From">{(field) => <input id={field} name="from" type="date" defaultValue={from ?? ''} />}</Field>
            <Field id={`${id}-to`} label="To">{(field) => <input id={field} name="to" type="date" defaultValue={to ?? ''} />}</Field>
          </div>
        </details>
      </Form>
      <nav aria-label="Stage" className={styles.stages}>
        {[null, ...ORDER_STAGES].map((one) => (
          <Link key={one ?? 'all'} to={page(0, { stage: one })} preventScrollReset aria-current={one === stage ? 'true' : undefined}>
            {one ? STAGE_LABEL[one] : 'All stages'}
          </Link>
        ))}
      </nav>
      <p className={styles.count} role="status">
        {busy ? 'Looking…' : `${total} ${total === 1 ? 'order' : 'orders'}`}
        {narrowed && !busy && <> <Link to="/admin/orders">Show all</Link></>}
      </p>
      {orders.length === 0 ? (
        <p className={styles.none}>{narrowed ? 'No order matches. Try fewer filters.' : 'No orders yet. They show here as soon as a customer saves one.'}</p>
      ) : (
        <ul className={styles.list}>{orders.map((order) => <OrderRow key={order.reference} order={order} now={now} showStage />)}</ul>
      )}
      {(skip > 0 || skip + PAGE < total) && (
        <nav className={styles.pages} aria-label="More orders">
          {skip > 0 && <Link to={page(Math.max(0, skip - PAGE))} className="button button-quiet">Newer</Link>}
          {skip + PAGE < total && <Link to={page(skip + PAGE)} className="button button-quiet">Older</Link>}
        </nav>
      )}
    </>
  );
}
