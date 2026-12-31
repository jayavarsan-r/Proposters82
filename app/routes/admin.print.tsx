import { data } from 'react-router';
import { z } from 'zod';
import { Planner } from '~/components/portal/planner';
import planner from '~/components/portal/planner.module.css';
import styles from '~/components/portal/today.module.css';
import { formatRupees } from '~/domain/money';
import { TEMPLATES } from '~/domain/sheets';
import { orderSchema } from '~/owner/orders';
import { printFileSchema, setFileSchema } from '~/owner/pieces';
import { answer, ask, jsonOf, pictureAddress, readFields, refuse, tell } from '~/owner/portal.server';
import { todayInIndia } from '~/lib/today';
import { requireOwner } from '~/owner/session.server';
import type { Route } from './+types/admin.print';

/** Time to look at the plan and make the PDFs. */
const HALF_AN_HOUR = 1800;
const queueSchema = z.object({ orders: z.array(orderSchema), files: z.array(printFileSchema), setFiles: z.array(setFileSchema), today: z.object({ sheets: z.int(), cost: z.int() }) });
const settingsSchema = z.object({ sheetMargin: z.int(), templates: z.array(z.object({ slug: z.enum(TEMPLATES), name: z.string(), on: z.boolean(), cost: z.int() })) });

export async function loader({ request }: Route.LoaderArgs) {
  const owner = await requireOwner(request);
  const { supabase, headers } = owner;
  const [{ orders, files, setFiles, today: printed }, { sheetMargin, templates }] = await Promise.all([ask(owner, queueSchema, 'print_queue'), ask(owner, settingsSchema, 'all_settings')]);
  const photos = new Map(orders.flatMap(({ items }) => items.flatMap((item) => item.photos.flatMap(({ file }) => (file ? [[file.id, file.path] as const] : [])))));
  const links = await supabase.photos.viewLinks([...photos.values()], HALF_AN_HOUR);
  return data(
    {
      orders: orders.map((order) => ({ ...order, items: order.items.map((item) => ({ ...item, picture: pictureAddress(supabase, item.picture) })) })),
      files, setFiles, printed, sheetMargin, templates,
      links: Object.fromEntries([...photos].flatMap(([id, path]) => (links.has(path) ? [[id, links.get(path)!]] : []))),
      today: todayInIndia(),
    },
    { headers },
  );
}

const sheetsSchema = z.array(z.object({ template: z.enum(TEMPLATES), pieces: z.array(z.object({ order: z.string().max(20), labels: z.array(z.string().max(300)) })) })).min(1).max(500);
export async function action({ request }: Route.ActionArgs) {
  const owner = await requireOwner(request);
  const form = await request.formData();
  const { fields, problem } = readFields(form, { run: z.uuid(), orders: jsonOf(z.array(z.uuid()).min(1)), sheets: jsonOf(sheetsSchema) });
  if (problem !== null) return refuse(owner, problem);
  return answer(owner, await tell(owner, 'save_print_run', { p_run: fields.run, p_orders: fields.orders, p_sheets: fields.sheets }), {
    changed: 'One of these orders changed in the meantime. This is the new plan. Look at it, then save its PDFs.',
  });
}

export default function AdminPrint({ loaderData: { orders, files, setFiles, printed, sheetMargin, templates, links, today } }: Route.ComponentProps) {
  return (
    <>
      <header className={styles.top}>
        <h1>Print</h1>
        <p>{printed.sheets > 0 && `Printed today: ${printed.sheets} ${printed.sheets === 1 ? 'sheet' : 'sheets'}, ${formatRupees(printed.cost)}`}</p>
      </header>
      {orders.length === 0 ? (
        <p role="status" className={styles.none}>{printed.sheets > 0 ? 'All printed. The orders are in production now.' : 'Nothing waits for the printer. Paid and confirmed orders show up here.'}</p>
      ) : (
        <div className={planner.layout}>
          <Planner orders={orders} files={files} setFiles={setFiles} templates={templates} margin={sheetMargin} links={links} today={today} />
        </div>
      )}
    </>
  );
}
