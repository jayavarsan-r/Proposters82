import { data, Link } from 'react-router';
import { z } from 'zod';
import { OrderRow } from '~/components/portal/order-row';
import styles from '~/components/portal/today.module.css';
import { STORE_FULL, STORE_NEARLY_FULL } from '~/domain/photo-upload';
import { withAddresses } from '~/owner/order-lists.server';
import { LISTS, todaySchema } from '~/owner/orders';
import { ask } from '~/owner/portal.server';
import { requireOwner } from '~/owner/session.server';
import type { Route } from './+types/admin.today';

const jobSchema = z.object({
  whatsapp: z.boolean(),
  lastJob: z.object({ at: z.string(), problems: z.array(z.string()) }).nullable(),
});
const TWO_DAYS = 48 * 60 * 60_000;

export async function loader({ request }: Route.LoaderArgs) {
  const owner = await requireOwner(request);
  const { supabase } = owner;
  const [today, { whatsapp, lastJob }, used] = await Promise.all([
    ask(owner, todaySchema, 'today_board'),
    ask(owner, jobSchema, 'portal_state'),
    supabase.asServer('storage_used').then((bytes) => z.int().parse(bytes)),
  ]);
  for (const name of LISTS) today[name].orders = withAddresses(today[name].orders, supabase);
  const now = Date.now();
  const megabytes = Math.round(used / 1024 / 1024);
  const warnings = [
    ...(whatsapp ? [] : [{ text: 'The shop has no WhatsApp number, so customers cannot send their order.', to: '/admin/settings', link: 'Add it' }]),
    ...(used >= STORE_FULL ? [{ text: `The photo store is full (${megabytes} MB). New orders ask for photos on WhatsApp.`, to: '/admin/more', link: 'Look at it' }]
      : used >= STORE_NEARLY_FULL ? [{ text: `The photo store is nearly full: ${megabytes} of 900 MB.`, to: '/admin/more', link: 'Look at it' }] : []),
    ...(lastJob && lastJob.problems.length > 0 ? [{ text: 'The daily job had a problem.', to: '/admin/more', link: 'See what' }]
      : lastJob && now - Date.parse(lastJob.at) > TWO_DAYS ? [{ text: 'The daily job has not run for two days, so old photos are not deleted.', to: '/admin/more', link: 'Look at it' }] : []),
  ];
  return data({ today, now, warnings }, { headers: owner.headers });
}

const QUESTIONS = {
  reply: { title: 'Need a reply', short: 'to reply', none: 'Nobody is waiting for a reply.', all: '/admin/orders?stage=received' },
  pay: { title: 'Check the payment', short: 'to check', none: 'No payment to check.', all: '/admin/orders?payment=unpaid' },
  print: { title: 'Print these', short: 'to print', none: 'Nothing waits for the printer.', all: '/admin/print' },
  send: { title: 'Pack and send', short: 'to send', none: 'Nothing to pack.', all: '/admin/orders?stage=in_production' },
} as const;
const day = new Intl.DateTimeFormat('en-IN', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'Asia/Kolkata' });

/** The first screen: who needs a reply, whose payment needs checking, and what must be printed. */
export default function AdminToday({ loaderData: { today, now, warnings } }: Route.ComponentProps) {
  // The one that comes first in a day's work is orange
  const first = LISTS.find((name) => today[name].count > 0);
  return (
    <>
      <header className={styles.top}>
        <h1>Today</h1>
        <p>{day.format(now)}</p>
      </header>
      {warnings.map(({ text, to, link }) => (
        <p key={text} className={styles.warning}>{text} <Link to={to}>{link}</Link></p>
      ))}
      <ul className={styles.tiles}>
        {LISTS.map((name) => (
          <li key={name}>
            <a href={`#${name}`} data-first={name === first || undefined} data-none={today[name].count === 0 || undefined}>
              <strong>{today[name].count}</strong> {QUESTIONS[name].short}
            </a>
          </li>
        ))}
      </ul>
      <div className={styles.lists}>
        {LISTS.map((name) => {
          const { title, none, all } = QUESTIONS[name];
          const { count, orders } = today[name];
          return (
            <section key={name} id={name} aria-labelledby={`${name}-title`}>
              <div className={styles.head}>
                <h2 id={`${name}-title`}>{title}</h2>
                {name === 'print' && count > 0 ? <Link to={all} className="text-link">Plan the sheets</Link>
                  : count > orders.length && <Link to={all} className="text-link">All {count}</Link>}
              </div>
              {count === 0 ? <p className={styles.none}>{none}</p> : <ul>{orders.map((order) => <OrderRow key={order.reference} order={order} now={now} />)}</ul>}
            </section>
          );
        })}
      </div>
    </>
  );
}
