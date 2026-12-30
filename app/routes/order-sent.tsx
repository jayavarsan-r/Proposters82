import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import { changeLastOrder, finishAttempt, useLastOrder } from '~/lib/checkout';
import { useHydrated } from '~/lib/use-hydrated';
import type { Route } from './+types/order-sent';
import styles from './order-sent.module.css';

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

export default function OrderSent() {
  const hydrated = useHydrated();
  const order = useLastOrder().last?.order;
  useEffect(finishAttempt, []);
  const message = useRef<HTMLParagraphElement>(null);
  const [copied, setCopied] = useState<boolean | null>(null);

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
          {order.saved && '. Now send us this message, so that we can confirm it. You pay nothing before that.'}
        </p>
        <p ref={message} className={styles.message}>{order.message}</p>
        {!order.saved ? (
          <p className="notice">
            This is a demo. The order was not saved, and nothing was sent.
            {!order.whatsappUrl && ' The WhatsApp button will show here once the shop adds its number.'}
          </p>
        ) : !order.whatsappUrl ? (
          <p className="notice">Copy the message and send it to us on Instagram. We have the order under its reference.</p>
        ) : null}
        <div className={styles.actions}>
          {order.whatsappUrl && (
            <a href={order.whatsappUrl} className="button">Open WhatsApp</a>
          )}
          <button
            type="button"
            className={`button ${order.whatsappUrl ? 'button-quiet' : ''}`}
            onClick={async () => message.current && setCopied(await copyText(message.current))}
          >
            Copy message
          </button>
          <Link to="/cart" className="text-link" onClick={changeLastOrder}>Change my order</Link>
        </div>
        <p role="status" className={styles.status}>
          {copied === true && 'Copied.'}
          {copied === false && 'Your browser did not allow copying. Press and hold the message to copy it.'}
        </p>
      </div>
    </main>
  );
}
