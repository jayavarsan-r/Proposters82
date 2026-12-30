import { data, Link } from 'react-router';
import { z } from 'zod';
import { OrderPhotos } from '~/components/portal/order-photos';
import { OrderPrints } from '~/components/portal/order-prints';
import { OrderProofs } from '~/components/portal/order-proofs';
import { OrderHistory, OrderNext, OrderNote, OrderPayments, OrderPrice, OrderSending } from '~/components/portal/order-side';
import styles from '~/components/portal/order-page.module.css';
import { BLOCK_TEXT, ORDER_STAGES } from '~/domain/order-stage';
import { orderPageSchema, PAYMENT_WAYS, proofFileSchema } from '~/owner/orders';
import { answer, ask, day, jsonOf, maybeRupees, pictureAddress, readFields, refuse, someRupees, tell } from '~/owner/portal.server';
import { todayInIndia } from '~/lib/today';
import { requireOwner } from '~/owner/session.server';
import type { Route } from './+types/admin.order';

/** How long the addresses of the photos work. */
const TEN_MINUTES = 600;

export async function loader({ request, params }: Route.LoaderArgs) {
  const owner = await requireOwner(request);
  const { supabase, headers } = owner;
  const order = await ask(owner, orderPageSchema.nullable(), 'read_order', { p_reference: params.reference.toUpperCase() });
  if (!order) throw data('noOrder', { status: 404, headers });
  const files = [...new Map(order.items.flatMap(({ photos }) => photos.flatMap(({ file }) => (file ? [[file.id, file.path] as const] : []))))];
  const links = await supabase.photos.viewLinks(files.map(([, path]) => path), TEN_MINUTES);
  return data(
    {
      order: { ...order, items: order.items.map((item) => ({ ...item, picture: pictureAddress(supabase, item.picture) })) },
      links: Object.fromEntries(files.flatMap(([id, path]) => (links.has(path) ? [[id, links.get(path)!]] : []))),
      today: todayInIndia(),
    },
    { headers },
  );
}

const PRICE_WORDS = { noRequest: 'This order has no design request to price.', tooMuch: 'The discount is more than the order costs.' };
const PAY_WORDS = { future: 'That day has not come yet.', tooMuch: 'That is more than you received for this order.' };

export async function action({ request }: Route.ActionArgs) {
  const owner = await requireOwner(request);
  const form = await request.formData();
  const id = z.uuid();
  switch (form.get('do')) {
    case 'move': {
      const { fields, problem } = readFields(form, { order: id, from: z.enum(ORDER_STAGES), to: z.enum(ORDER_STAGES), reason: z.string().max(300).optional() });
      if (problem !== null) return refuse(owner, problem);
      const word = await tell(owner, 'move_order', { p_order: fields.order, p_from: fields.from, p_to: fields.to, p_reason: fields.reason ?? null });
      return answer(owner, word, { ...BLOCK_TEXT, reasonMissing: 'Say why, in a few words.', notAllowed: 'The order cannot go there from here.' });
    }
    case 'pay': {
      const { fields, problem } = readFields(form, {
        id, order: id, kind: z.enum(['payment', 'refund']), amount: maybeRupees, on: day, method: z.enum(Object.keys(PAYMENT_WAYS)), note: z.string().max(300),
      });
      if (problem !== null) return refuse(owner, problem);
      if (!fields.amount) return refuse(owner, 'Type the amount.');
      const word = await tell(owner, 'record_payment', {
        p_id: fields.id, p_order: fields.order, p_kind: fields.kind, p_amount: fields.amount, p_method: fields.method, p_received_on: fields.on, p_note: fields.note,
      });
      return answer(owner, word, PAY_WORDS);
    }
    case 'void': {
      const { fields, problem } = readFields(form, { payment: id });
      if (problem !== null) return refuse(owner, problem);
      return answer(owner, await tell(owner, 'void_payment', { p_id: fields.payment }), { refundFirst: 'Cross out the refund first.' });
    }
    case 'price': {
      const { fields, problem } = readFields(form, { order: id, quote: maybeRupees.optional(), delivery: maybeRupees.optional(), discount: someRupees });
      if (problem !== null) return refuse(owner, problem);
      const word = await tell(owner, 'price_order', {
        // Pickup has no delivery field, and costs nothing
        p_order: fields.order, p_quote: fields.quote ?? null, p_delivery: fields.delivery === undefined ? 0 : fields.delivery, p_discount: fields.discount,
      });
      return answer(owner, word, PRICE_WORDS);
    }
    case 'sending': {
      const { fields, problem } = readFields(form, {
        order: id, courier: z.string().trim().max(60).default(''), tracking: z.string().trim().max(60).default(''), courierCost: someRupees.optional(), packingCost: someRupees,
      });
      if (problem !== null) return refuse(owner, problem);
      return answer(owner, await tell(owner, 'note_sending', {
        p_order: fields.order, p_courier_name: fields.courier, p_courier_number: fields.tracking, p_courier_cost: fields.courierCost ?? 0, p_packing_cost: fields.packingCost,
      }));
    }
    case 'note': {
      const { fields, problem } = readFields(form, { order: id, note: z.string().max(4000) });
      if (problem !== null) return refuse(owner, problem);
      return answer(owner, await tell(owner, 'write_note', { p_order: fields.order, p_note: fields.note }));
    }
    case 'proof': {
      const { fields, problem } = readFields(form, { id, item: id, files: jsonOf(z.array(proofFileSchema).min(1).max(40), 'Choose the print files first.') });
      if (problem !== null) return refuse(owner, problem);
      return answer(owner, await tell(owner, 'add_proof', { p_id: fields.id, p_item: fields.item, p_files: fields.files }));
    }
    case 'approve': {
      const { fields, problem } = readFields(form, { proof: id });
      if (problem !== null) return refuse(owner, problem);
      return answer(owner, await tell(owner, 'approve_proof', { p_proof: fields.proof }), { changed: 'There is a newer version. The customer has to approve that one.' });
    }
    case 'again': {
      const { fields, problem } = readFields(form, { order: id });
      if (problem !== null) return refuse(owner, problem);
      return answer(owner, await tell(owner, 'print_again', { p_order: fields.order }));
    }
    default:
      return refuse(owner, 'This button does nothing.');
  }
}

export const meta: Route.MetaFunction = ({ params }) => [{ title: `${params.reference} | Pro Posters` }, { name: 'robots', content: 'noindex, nofollow' }];

const saved = new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Kolkata' });

export default function AdminOrder({ loaderData: { order, links, today } }: Route.ComponentProps) {
  const { reference, firstName, handover, pin, createdAt, walls, items, stage, events, photosLater, message } = order;
  const closed = stage === 'delivered' || stage === 'cancelled';
  return (
    <div className={styles.page}>
      <header className={styles.top}>
        <Link to="/admin/orders" className="text-link">Orders</Link>
        <h1>{reference}</h1>
        <p>
          {firstName}, {handover === 'delivery' ? `delivery to PIN ${pin}` : 'stall pickup'}. Saved {saved.format(new Date(createdAt))}.
        </p>
      </header>
      <div className={styles.next}><OrderNext order={order} /></div>
      <div className={styles.main}>
        <section aria-labelledby="prints-title">
          <h2 id="prints-title">What to print</h2>
          <OrderPrints walls={walls} items={items} links={links} underRequest={(item) => <OrderProofs item={item} closed={closed} />} />
        </section>
        <OrderPhotos reference={reference} items={items} links={links} later={photosLater} />
        <details className={styles.message}>
          <summary>The customer’s WhatsApp message</summary>
          <pre>{message}</pre>
        </details>
      </div>
      <div className={styles.side}>
        <OrderPrice order={order} />
        <OrderPayments order={order} today={today} />
        <OrderSending key={`${order.courierNumber} ${order.courierCost} ${order.packingCost}`} order={order} />
        <OrderNote order={order} />
        <OrderHistory events={events} />
      </div>
    </div>
  );
}
