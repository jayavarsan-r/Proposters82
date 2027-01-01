import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import { shopData } from '~/data/index.server';
import { formatRupees } from '~/domain/money';
import { useCount } from '~/lib/count';
import { changeLastOrder, finishAttempt, noteOpened, useLastOrder } from '~/lib/checkout';
import { INSTAGRAM } from '~/lib/shop-words';
import { useHydrated } from '~/lib/use-hydrated';
import type { Route } from './+types/order-sent';
import styles from './order-sent.module.css';

export async function loader() {
  return { wallPhoto: (await shopData.rules()).offers.wallPhoto };
}

export const meta: Route.MetaFunction = () => [
  { title: 'Your WhatsApp message | Pro Posters' },
  { name: 'robots', content: 'noindex' },
];

/** The clipboard needs HTTPS. Selecting the text and copying it the old way works everywhere. */
async function copyText(element: HTMLElement): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(element.textContent);
    return true;
  } catch {
    window.getSelection()?.selectAllChildren(element);
    return document.execCommand('copy');
  }
}

export default function OrderSent({ loaderData: { wallPhoto } }: Route.ComponentProps) {
  const hydrated = useHydrated();
  const { last } = useLastOrder();
  const order = last?.order;
  useEffect(finishAttempt, []);
  const message = useRef<HTMLParagraphElement>(null);
  const [copied, setCopied] = useState<boolean | null>(null);
  const count = useCount();
  // An order goes straight on to the chat with the shop, with the message typed in. Only "Send" is left to press
  const chat = hydrated && !last?.opened ? order?.whatsappUrl : null;
  useEffect(() => {
    if (!chat) return;
    noteOpened();
    count('whatsappOpened');
    window.location.assign(chat);
  }, [chat, count]);

  if (!hydrated || !order) {
    return (
      <main className="section">
        <h1>{hydrated ? 'No order here' : 'Your message'}</h1>
        {hydrated && (
          <>
            <p className={styles.emptyText}>Orders start in your bag.</p>
            <Link to="/cart" className="button">Go to your bag</Link>
          </>
        )}
      </main>
    );
  }

  return (
    <main className={styles.page}>
      <div className={styles.inner}>
        <h1>{order.saved ? 'Your order is saved.' : 'Your message is ready.'}</h1>
        <p className={styles.lead}>
          Reference <strong>{order.reference}</strong>
          {order.whatsappUrl ? '. Press Send in WhatsApp. Then we confirm it, and you pay nothing before that.' : order.saved && '. Now send us this message, so that we can confirm it. You pay nothing before that.'}
        </p>
        <p ref={message} className={styles.message}>{order.message}</p>
        {!order.saved ? (
          <p className="notice">
            This is a demo. The order and the address are not saved here{order.whatsappUrl ? ', but the message in WhatsApp is real.' : ', and nothing was sent.'}
          </p>
        ) : !order.whatsappUrl ? (
          <p className="notice">Copy the message and send it to us on <a href={INSTAGRAM.url}>Instagram</a>. We have the order under its reference.</p>
        ) : null}
        <div className={styles.actions}>
          {order.whatsappUrl ? (
            <a href={order.whatsappUrl} className="button" onClick={() => count('whatsappOpened')}>Open WhatsApp</a>
          ) : (
            <button type="button" className="button" onClick={async () => message.current && setCopied(await copyText(message.current))}>
              Copy message
            </button>
          )}
          <Link to="/cart" className="text-link" onClick={changeLastOrder}>Change my order</Link>
        </div>
        {wallPhoto.off !== null && (
          <p className={styles.later}>
            <strong>{formatRupees(wallPhoto.off)} off your next order.</strong> When your posters hang, send us a photo of the wall in the same
            chat. It counts for your next order from {formatRupees(wallPhoto.from)}. We ask you before we show the photo to anybody.
          </p>
        )}
        <p role="status" className={styles.status}>
          {copied === true && 'Copied.'}
          {copied === false && 'Your browser did not allow copying. Press and hold the message to copy it.'}
        </p>
      </div>
    </main>
  );
}
