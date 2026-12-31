import { data, Link } from 'react-router';
import { z } from 'zod';
import styles from '~/components/portal/sets.module.css';
import { SetListing } from '~/components/set-listing';
import { bundlePicture, bundleSchema } from '~/owner/bundles';
import { STATUS_LABEL } from '~/owner/designs';
import { ask } from '~/owner/portal.server';
import { requireOwner } from '~/owner/session.server';
import { rulesOnlySchema } from '~/owner/settings';
import type { Route } from './+types/admin.set';

export async function loader({ request, params }: Route.LoaderArgs) {
  const owner = await requireOwner(request);
  const [bundles, { rules }] = await Promise.all([ask(owner, z.array(bundleSchema), 'all_bundles'), ask(owner, rulesOnlySchema, 'all_settings')]);
  const bundle = bundles.find(({ id }) => id === params.id);
  if (!bundle) throw data('noSet', { status: 404, headers: owner.headers });
  const address = owner.supabase.pictures.address;
  const pictures = bundle.pictures.map(({ picture, alt }) => ({ alt, large: bundlePicture(picture, 1600, address), small: bundlePicture(picture, 400, address) }));
  return data({ set: { ...bundle, pictures }, rules }, { headers: owner.headers });
}

/** The listing as customers will see it, and under it what only the owner needs. Prices and publishing come later. */
export default function AdminSet({ loaderData: { set, rules } }: Route.ComponentProps) {
  return (
    <>
      <p className={styles.top}>
        <Link to="/admin/sets" className="text-link">Split posters and collections</Link>
        <span>{STATUS_LABEL[set.status]}</span>
      </p>
      <SetListing key={set.id} set={set} rules={rules} />
      <section aria-labelledby="yours" className={styles.yours}>
        <h2 id="yours">Only for you</h2>
        <dl className={styles.facts}>
          {([['Arrangement', set.configuration], ['Address', set.slug], ['Search words', set.searchWords.join(', ')]] as const).map(([name, value]) => (
            <div key={name}><dt>{name}</dt><dd>{value}</dd></div>
          ))}
        </dl>
      </section>
    </>
  );
}
