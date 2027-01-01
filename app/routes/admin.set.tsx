import { data, Link } from 'react-router';
import { z } from 'zod';
import { Act, Field, Rupees } from '~/components/portal/act';
import styles from '~/components/portal/sets.module.css';
import { SetListing } from '~/components/set-listing';
import { bundlePictures, bundleSchema } from '~/data/bundles';
import { countSheets } from '~/domain/sets';
import { STATUS_LABEL } from '~/owner/designs';
import { ask } from '~/owner/portal.server';
import { requireOwner } from '~/owner/session.server';
import { rulesOnlySchema } from '~/owner/settings';
import type { Route } from './+types/admin.set';

export { action } from './admin.sets';

export async function loader({ request, params }: Route.LoaderArgs) {
  const owner = await requireOwner(request);
  const [bundles, { rules }] = await Promise.all([ask(owner, z.array(bundleSchema), 'all_bundles'), ask(owner, rulesOnlySchema, 'all_settings')]);
  const bundle = bundles.find(({ id }) => id === params.id);
  if (!bundle) throw data('noSet', { status: 404, headers: owner.headers });
  return data({ set: { ...bundle, pictures: bundlePictures(bundle.pictures, owner.supabase.pictures.address) }, rules }, { headers: owner.headers });
}

const TO = { published: 'Publish', archived: 'Take out of the shop', draft: 'Back to draft' } as const;
const NEXT = { draft: ['published', 'archived'], published: ['archived'], archived: ['published', 'draft'] } as const;

/** The listing as customers see it, with its price and what can be done with it, and under it what only the owner needs. */
export default function AdminSet({ loaderData: { set, rules } }: Route.ComponentProps) {
  const { id, status, price, printFiles } = set;
  const sheets = countSheets(set);
  const ids = <input type="hidden" name="ids" value={JSON.stringify([id])} />;
  return (
    <>
      <p className={styles.top}>
        <Link to="/admin/sets" className="text-link">Split posters and collections</Link>
        <span>{STATUS_LABEL[status]}</span>
        {status === 'published' && <Link to={`/sets/${set.slug}`} className="text-link">See it in the shop</Link>}
      </p>
      <SetListing key={id} set={set} rules={rules} portal>
        <div className={styles.sell}>
          <Act what="price" done="Saved." className={styles.price}>
            {(busy) => (
              <>
                {ids}
                <Rupees key={price} id="price" name="price" label="Price" value={price} />
                <button type="submit" className="button button-quiet" disabled={busy}>Save price</button>
              </>
            )}
          </Act>
          <div className={styles.next}>
            {NEXT[status].map((to) => (
              <Act key={to} what={to}>
                {(busy) => <>{ids}<button type="submit" className={to === 'published' ? 'button' : 'button button-quiet'} disabled={busy}>{TO[to]}</button></>}
              </Act>
            ))}
          </div>
        </div>
      </SetListing>
      <section aria-labelledby="words" className={styles.yours}>
        <h2 id="words">Name and words</h2>
        <Act key={id} what="words" done="Saved." className={styles.words}>
          {(busy) => (
            <>
              <input type="hidden" name="id" value={id} />
              <Field id="title" label="Name" help="The address of its page stays the same.">{(field, about) => <input id={field} name="title" defaultValue={set.title} maxLength={120} required aria-describedby={about} />}</Field>
              <Field id="description" label="What the picture shows">{(field) => <textarea id={field} name="description" rows={3} defaultValue={set.description} maxLength={600} required />}</Field>
              <Field id="search-words" label="Search words" help="With a comma between them: rajini, superstar, ரஜினி">{(field, about) => <textarea id={field} name="words" rows={2} defaultValue={set.searchWords.join(', ')} maxLength={600} aria-describedby={about} />}</Field>
              <button type="submit" className="button button-quiet" disabled={busy}>{busy ? 'Saving…' : 'Save name and words'}</button>
            </>
          )}
        </Act>
      </section>
      <section aria-labelledby="yours" className={styles.yours}>
        <h2 id="yours">Only for you</h2>
        <dl className={styles.facts}>
          {([
            ['Print files', printFiles === sheets ? `All ${sheets} are known to the print planner` : `${printFiles} of ${sheets} are known. Run “npm run upload-catalogue -- --print-files”`],
            ['Arrangement', set.configuration], ['Address', set.slug],
          ] as const).map(([name, value]) => (
            <div key={name}><dt>{name}</dt><dd>{value}</dd></div>
          ))}
        </dl>
      </section>
    </>
  );
}
