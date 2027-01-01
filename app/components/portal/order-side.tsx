import { useState, type ReactNode } from 'react';
import { Link } from 'react-router';
import { formatRupees } from '~/domain/money';
import { BLOCK_TEXT, isBack, nextStages, nextStep, ORDER_STAGES, PAYMENT_LABEL, productionBlocks, STAGE_LABEL, type OrderStage } from '~/domain/order-stage';
import { newUuid } from '~/lib/new-id';
import { PAYMENT_WAYS, receivedOf, type OrderPage } from '~/owner/orders';
import { Act, Field, Rupees } from './act';
import styles from './order-side.module.css';

/** The way of an order, as small posters that fill up. */
const WAY: readonly OrderStage[] = ORDER_STAGES.filter((stage) => stage !== 'cancelled');

export function StageTrack({ stage, handover }: { stage: OrderStage; handover: 'delivery' | 'pickup' }) {
  const way = WAY.filter((one) => one !== (handover === 'pickup' ? 'shipped' : 'ready_for_pickup'));
  const at = way.indexOf(stage);
  return (
    <div className={styles.track} data-off={stage === 'cancelled' || undefined}>
      <ol aria-hidden="true">{way.map((one, index) => <li key={one} data-done={index < at || undefined} data-now={index === at || undefined} />)}</ol>
      <p>{STAGE_LABEL[stage]}</p>
    </div>
  );
}

const MOVE_TEXT: Record<OrderStage, string> = {
  awaiting_message: 'Back to “Awaiting message”',
  received: 'The message arrived',
  quoted: 'I sent the price',
  confirmed: 'The customer confirmed',
  in_production: 'Start production',
  packed: 'It is packed',
  shipped: 'The courier has it',
  ready_for_pickup: 'It is ready for pickup',
  delivered: 'The customer has it',
  cancelled: 'Cancel the order',
};

/** One button with the next thing to do, and everything else behind "Change the stage". */
export function OrderNext({ order }: { order: OrderPage }) {
  const { id, stage, handover, cancelReason, total, payments, printedAt } = order;
  const next = nextStep(order);
  const blocks = stage === 'confirmed' ? productionBlocks(order) : [];
  const waiting = blocks.filter((block) => block !== 'unpaid');
  const others = nextStages(order).filter((to) => !(next?.do === 'move' && next.to === to));
  const open = Math.max(0, total - receivedOf(payments));
  const move = (to: OrderStage) => (
    <>
      <input type="hidden" name="order" value={id} />
      <input type="hidden" name="from" value={stage} />
      <input type="hidden" name="to" value={to} />
    </>
  );
  return (
    <section className={styles.next} aria-label="What to do now">
      <StageTrack stage={stage} handover={handover} />
      {cancelReason && <p>{cancelReason}</p>}
      {blocks.length > 0 && <ul className={styles.blocks}>{blocks.map((block) => <li key={block}>{BLOCK_TEXT[block]}</li>)}</ul>}
      {next?.do === 'print' && waiting.includes('photoMissing') && <a href="#photos-title" className="button">Add the photos</a>}
      {next?.do === 'price' && <a href="#price" className="button">Name a price</a>}
      {next?.do === 'pay' && <a href="#payment" className="button">{open > 0 ? `Record ${formatRupees(open)}` : 'Record the payment'}</a>}
      {next?.do === 'print' && waiting.length === 0 && <Link to="/admin/print" className="button">Plan the print sheets</Link>}
      {next?.do === 'move' && (
        <Act what="move">{(busy) => <>{move(next.to)}<button type="submit" className="button" disabled={busy}>{MOVE_TEXT[next.to]}</button></>}</Act>
      )}
      <details className={styles.more}>
        <summary>Change the stage</summary>
        <div>
          {others.map((to) => (
            <Act key={to} what="move">
              {(busy) => <>{move(to)}<button type="submit" className={styles.other} disabled={busy}>{isBack(stage, to) || stage === 'cancelled' ? `Back to “${STAGE_LABEL[to]}”` : MOVE_TEXT[to]}</button></>}
            </Act>
          ))}
          {printedAt && ['in_production', 'packed', 'ready_for_pickup'].includes(stage) && (
            <Act what="again">
              {(busy) => <><input type="hidden" name="order" value={id} /><button type="submit" className={styles.other} disabled={busy}>Print it again, a print was damaged</button></>}
            </Act>
          )}
          {stage !== 'cancelled' && (
            <Act what="move" className={styles.cancel}>
              {(busy) => (
                <>
                  {move('cancelled')}
                  <Field id="reason" label="Cancel it, because">{(field) => <input id={field} name="reason" maxLength={300} required placeholder="Did not answer" />}</Field>
                  <button type="submit" className="button button-quiet" disabled={busy}>Cancel the order</button>
                </>
              )}
            </Act>
          )}
        </div>
      </details>
    </section>
  );
}

function Part({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return <section id={id} aria-labelledby={`${id}-title`} className={styles.part}><h2 id={`${id}-title`}>{title}</h2>{children}</section>;
}

export function OrderPrice({ order: { id, prints, quote, quoteNeeded, delivery, discount, total, handover } }: { order: OrderPage }) {
  const [editing, setEditing] = useState(false);
  const missing = quoteNeeded && quote === null;
  return (
    <Part id="price" title="Price">
      <dl className={styles.sums}>
        {prints > 0 && <div><dt>Prints</dt><dd>{formatRupees(prints)}</dd></div>}
        {quoteNeeded && <div><dt>Custom design</dt><dd>{quote === null ? 'No price yet' : formatRupees(quote)}</dd></div>}
        {handover === 'delivery' && <div><dt>Delivery</dt><dd>{delivery === null ? 'No price yet' : delivery === 0 ? 'Free' : formatRupees(delivery)}</dd></div>}
        {discount > 0 && <div><dt>Discount</dt><dd>−{formatRupees(discount)}</dd></div>}
        <div><dt>Total</dt><dd>{missing ? 'Quote needed' : formatRupees(total)}</dd></div>
      </dl>
      {editing || missing ? (
        <Act what="price" className={styles.form} onDone={() => setEditing(false)}>
          {(busy) => (
            <>
              <input type="hidden" name="order" value={id} />
              {quoteNeeded && <Rupees id="quote" name="quote" label="Custom design" value={quote} />}
              {handover === 'delivery' && <Rupees id="delivery" name="delivery" label="Delivery" value={delivery} help="0 is free delivery" />}
              <Rupees id="discount" name="discount" label="Discount" value={discount || null} help="Also for a photo of their wall, see Settings" />
              <button type="submit" className="button button-quiet" disabled={busy}>{busy ? 'Saving…' : 'Save the price'}</button>
            </>
          )}
        </Act>
      ) : (
        <button type="button" className={styles.link} onClick={() => setEditing(true)}>Change the price</button>
      )}
    </Part>
  );
}

const shortDay = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', timeZone: 'UTC' });

export function OrderPayments({ order: { id, total, payment, payments }, today }: { order: OrderPage; today: string }) {
  const [form, setForm] = useState<'payment' | 'refund' | null>(null);
  const received = receivedOf(payments);
  return (
    <Part id="payment" title="Payment">
      <p className={styles.paid} data-paid={payment === 'paid' || undefined}>
        <strong>{PAYMENT_LABEL[payment]}</strong> {total > 0 && `${formatRupees(received)} of ${formatRupees(total)} received`}
      </p>
      {payments.length > 0 && (
        <ul className={styles.payments}>
          {payments.map(({ id: entry, kind, amount, method, receivedOn, note, voided }) => (
            <li key={entry} data-void={voided || undefined}>
              <span>
                <strong>{kind === 'refund' && '−'}{formatRupees(amount)}</strong> {PAYMENT_WAYS[method]}, {shortDay.format(new Date(receivedOn))}
                {kind === 'refund' && ', given back'}{voided && ', crossed out'}
                {note && <span>{note}</span>}
              </span>
              {!voided && (
                <Act what="void">
                  {(busy) => <><input type="hidden" name="payment" value={entry} /><button type="submit" className={styles.link} disabled={busy}>Cross out<span className="visually-hidden"> {formatRupees(amount)}</span></button></>}
                </Act>
              )}
            </li>
          ))}
        </ul>
      )}
      {form ? (
        <PaymentForm key={form} order={id} kind={form} amount={form === 'payment' ? Math.max(0, total - received) : received} today={today} onDone={() => setForm(null)} />
      ) : (
        <div className={styles.links}>
          <button type="button" className="button button-quiet" onClick={() => setForm('payment')}>Record a payment</button>
          {received > 0 && <button type="button" className={styles.link} onClick={() => setForm('refund')}>Record a refund</button>}
        </div>
      )}
    </Part>
  );
}

function PaymentForm({ order, kind, amount, today, onDone }: { order: string; kind: 'payment' | 'refund'; amount: number; today: string; onDone: () => void }) {
  // One form is one entry, however often its button is pressed
  const [id] = useState(newUuid);
  return (
    <Act what="pay" className={styles.form} onDone={onDone}>
      {(busy) => (
        <>
          <input type="hidden" name="id" value={id} />
          <input type="hidden" name="order" value={order} />
          <input type="hidden" name="kind" value={kind} />
          <Rupees id="amount" name="amount" label={kind === 'refund' ? 'You gave back' : 'You received'} value={amount || null} />
          <Field id="day" label="On">{(field) => <input id={field} name="on" type="date" defaultValue={today} max={today} required />}</Field>
          <fieldset className={styles.ways}>
            <legend>How</legend>
            {Object.entries(PAYMENT_WAYS).map(([way, name]) => (
              <label key={way}><input type="radio" name="method" value={way} defaultChecked={way === 'upi'} />{name}</label>
            ))}
          </fieldset>
          <Field id="payment-note" label="Note">{(field) => <input id={field} name="note" maxLength={300} autoComplete="off" />}</Field>
          <div className={styles.links}>
            <button type="submit" className="button button-quiet" disabled={busy}>{busy ? 'Saving…' : kind === 'refund' ? 'Save the refund' : 'Save the payment'}</button>
            <button type="button" className={styles.link} onClick={onDone}>Cancel</button>
          </div>
        </>
      )}
    </Act>
  );
}

/** What goes on the parcel. */
function SendTo({ label }: { label: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className={styles.to}>
      <address>{label}</address>
      <button type="button" className={styles.link} onClick={() => navigator.clipboard.writeText(label).then(() => setCopied(true), () => setCopied(false))}>Copy address</button>
      <span role="status">{copied && 'Copied.'}</span>
    </div>
  );
}

export function OrderSending({ order: { id, handover, firstName, address, pin, courierName, courierNumber, courierCost, packingCost } }: { order: OrderPage }) {
  return (
    <Part id="sending" title={handover === 'delivery' ? 'Packing and courier' : 'Packing'}>
      {handover === 'delivery' && (address ? <SendTo label={`${firstName}\n${address}\nTamil Nadu ${pin}`} /> : <p className={styles.gone}>PIN {pin}. The address is deleted, like the photos.</p>)}
      <Act what="sending" className={styles.form} done="Saved.">
        {(busy) => (
          <>
            <input type="hidden" name="order" value={id} />
            {handover === 'delivery' && (
              <>
                <Field id="courier" label="Courier">{(field) => <input id={field} name="courier" defaultValue={courierName ?? ''} maxLength={60} autoComplete="off" />}</Field>
                <Field id="tracking" label="Tracking number">{(field) => <input id={field} name="tracking" defaultValue={courierNumber ?? ''} maxLength={60} autoComplete="off" />}</Field>
                <Rupees id="courier-cost" name="courierCost" label="Courier costs you" value={courierCost || null} />
              </>
            )}
            <Rupees id="packing-cost" name="packingCost" label="Packing costs you" value={packingCost || null} />
            <button type="submit" className="button button-quiet" disabled={busy}>{busy ? 'Saving…' : 'Save'}</button>
          </>
        )}
      </Act>
    </Part>
  );
}

export function OrderNote({ order: { id, privateNote } }: { order: OrderPage }) {
  return (
    <Part id="note" title="Private note">
      <Act what="note" className={styles.form} done="Saved.">
        {(busy) => (
          <>
            <input type="hidden" name="order" value={id} />
            <Field id="private-note" label="Only owners see this">{(field) => <textarea id={field} name="note" rows={3} defaultValue={privateNote} maxLength={4000} />}</Field>
            <button type="submit" className="button button-quiet" disabled={busy}>{busy ? 'Saving…' : 'Save the note'}</button>
          </>
        )}
      </Act>
    </Part>
  );
}

const moment = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Kolkata' });
const stageName = (value: unknown) => STAGE_LABEL[value as OrderStage] ?? String(value);
const money = (value: unknown) => formatRupees(Number(value));

/** One line of the history, in words. */
function describeEvent({ event, details }: OrderPage['events'][number]): string {
  switch (event) {
    case 'saved': return 'saved the order';
    case 'stage': return `moved it to “${stageName(details?.to)}”${details?.reason ? `: ${String(details.reason)}` : ''}`;
    case 'payment': return details?.amount ? `recorded ${money(details.amount)}` : `made it ${String(details?.to)}`;
    case 'refund': return `recorded a refund of ${money(details?.amount)}`;
    case 'crossedOut': return `crossed out ${money(details?.amount)}`;
    case 'price': return `changed the total from ${money(details?.from)} to ${money(details?.to)}`;
    case 'sending': return 'changed packing and courier';
    case 'note': return 'changed the private note';
    case 'proof': return `added proof ${String(details?.version)}`;
    case 'approved': return `noted that proof ${String(details?.version)} is approved`;
    case 'photo': return 'added a photo';
    case 'photosDeleted': return `deleted ${String(details?.photos)} photos, as promised`;
    case 'printed': return 'printed it';
    case 'printAgain': return 'put it back on the print list';
    default: return event;
  }
}

export function OrderHistory({ events }: { events: OrderPage['events'] }) {
  return (
    <Part id="history" title="Who did what">
      <ol className={styles.events}>
        {events.map((event, index) => (
          <li key={index}><time dateTime={event.at}>{moment.format(new Date(event.at))}</time> <span>{event.who} {describeEvent(event)}</span></li>
        ))}
      </ol>
    </Part>
  );
}
