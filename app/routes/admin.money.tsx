import type { CSSProperties } from 'react';
import { data, Link } from 'react-router';
import { z } from 'zod';
import styles from '~/components/portal/money.module.css';
import { formatRupees } from '~/domain/money';
import { ask } from '~/owner/portal.server';
import { requireOwner } from '~/owner/session.server';
import type { Route } from './+types/admin.money';

const monthSchema = z.object({
  month: z.string(), received: z.int(), refunded: z.int(), printing: z.int(), packing: z.int(), courier: z.int(), orders: z.int(), sheets: z.int(),
});
type Month = z.infer<typeof monthSchema>;
const reportSchema = z.object({
  totals: z.object({ wallOpened: z.int(), firstEdit: z.int(), wallAdded: z.int(), orderSaved: z.int(), whatsappOpened: z.int() }),
  walls: z.array(z.object({ name: z.string(), opened: z.int(), added: z.int() })),
});
type Report = z.infer<typeof reportSchema>;
const DAYS = 30;

export async function loader({ request }: Route.LoaderArgs) {
  const owner = await requireOwner(request);
  const [months, report] = await Promise.all([
    ask(owner, z.array(monthSchema), 'money_report'),
    ask(owner, reportSchema, 'wall_report', { p_days: DAYS }),
  ]);
  return data({ months, report }, { headers: owner.headers });
}

const left = ({ received, refunded, printing, packing, courier }: Month) => received - refunded - printing - packing - courier;
const nameOf = (month: string) => new Intl.DateTimeFormat('en-IN', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${month}-01T00:00:00Z`));
const signed = (amount: number) => (amount < 0 ? `−${formatRupees(-amount)}` : formatRupees(amount));
const less = (amount: number) => (amount === 0 ? formatRupees(0) : `−${formatRupees(amount)}`);

function Lines({ month }: { month: Month }) {
  return (
    <dl>
      <div><dt>Received <span>{month.orders} {month.orders === 1 ? 'order' : 'orders'}</span></dt><dd>{formatRupees(month.received)}</dd></div>
      <div><dt>Refunds</dt><dd>{less(month.refunded)}</dd></div>
      <div><dt>Printing <span>{month.sheets} {month.sheets === 1 ? 'sheet' : 'sheets'}</span></dt><dd>{less(month.printing)}</dd></div>
      <div><dt>Packing</dt><dd>{less(month.packing)}</dd></div>
      <div><dt>Courier</dt><dd>{less(month.courier)}</dd></div>
    </dl>
  );
}

const STEPS = [
  ['wallOpened', 'Walls opened'], ['firstEdit', 'Changed something'], ['wallAdded', 'Put in the bag'], ['orderSaved', 'Orders saved, of all kinds'], ['whatsappOpened', 'WhatsApp opened'],
] as const;

/** From an opened wall to WhatsApp. The bars show where people stop. */
function WallNumbers({ totals, walls }: Report) {
  const most = Math.max(1, ...Object.values(totals));
  return (
    <section aria-labelledby="walls" className={styles.walls}>
      <h2 id="walls">From wall to order</h2>
      <p className={styles.intro}>The last {DAYS} days. Numbers only, never who it was. Your own visits do not count while you are signed in here.</p>
      <dl>
        {STEPS.map(([step, label]) => (
          <div key={step} style={{ '--part': totals[step] / most } as CSSProperties}><dt>{label}</dt><dd>{totals[step]}</dd></div>
        ))}
      </dl>
      {walls.length > 0 && (
        <table>
          <thead><tr><th scope="col">Wall</th><th scope="col">Opened</th><th scope="col">In bags</th></tr></thead>
          <tbody>{walls.map(({ name, opened, added }) => <tr key={name}><th scope="row">{name}</th><td>{opened}</td><td>{added}</td></tr>)}</tbody>
        </table>
      )}
    </section>
  );
}

export default function AdminMoney({ loaderData: { months, report } }: Route.ComponentProps) {
  const [now, ...before] = months;
  return (
    <>
      <h1>Money</h1>
      <p className={styles.intro}>Only money that came in counts. An unpaid order is never in here.</p>
      {!now ? <p className={styles.none}>No payment is recorded yet. Open an order and record one.</p> : (
        <section className={styles.now} aria-labelledby="now">
          <h2 id="now">{nameOf(now.month)}</h2>
          <p className={styles.left}><strong>{signed(left(now))}</strong> left after costs</p>
          <Lines month={now} />
          <p className={styles.help}>What a sheet costs is in <Link to="/admin/settings#print">Settings</Link>. Packing and courier are on each order.</p>
        </section>
      )}
      {before.length > 0 && (
        <section aria-labelledby="before" className={styles.before}>
          <h2 id="before">Earlier months</h2>
          {before.map((month) => (
            <details key={month.month}>
              <summary>{nameOf(month.month)} <strong>{signed(left(month))}</strong></summary>
              <Lines month={month} />
            </details>
          ))}
        </section>
      )}
      <WallNumbers {...report} />
    </>
  );
}
