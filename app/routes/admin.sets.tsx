import { useState } from 'react';
import { data, Link } from 'react-router';
import { z } from 'zod';
import { ShopTabs } from '~/components/portal/frame';
import styles from '~/components/portal/sets.module.css';
import { formatRupees } from '~/domain/money';
import { bundlePicture, bundleSchema, KIND_LABEL, kindOf, sheetsText } from '~/owner/bundles';
import { STATUS_LABEL } from '~/owner/designs';
import { ask } from '~/owner/portal.server';
import { requireOwner } from '~/owner/session.server';
import type { Route } from './+types/admin.sets';

export async function loader({ request }: Route.LoaderArgs) {
  const owner = await requireOwner(request);
  const bundles = await ask(owner, z.array(bundleSchema), 'all_bundles');
  return data(
    {
      sets: bundles.map(({ id, kind, tier, title, sku, category, sheets, pictures, price, status }) => ({
        id, kind, title, sku, category, price, status, kindText: kindOf({ kind, tier }), sheets: sheetsText({ sheets }),
        picture: bundlePicture(pictures[0]!.picture, 400, owner.supabase.pictures.address),
      })),
    },
    { headers: owner.headers },
  );
}

const KINDS = [null, 'split', 'collection'] as const;

export default function AdminSets({ loaderData: { sets } }: Route.ComponentProps) {
  const [kind, setKind] = useState<(typeof KINDS)[number]>(null);
  return (
    <>
      <ShopTabs />
      <h1>Split posters and collections</h1>
      {sets.length === 0 ? <p className={styles.none}>None yet. They come from the catalogue, with “npm run upload-catalogue”.</p> : (
        <div role="group" aria-label="Kind" className={styles.kinds}>
          {KINDS.map((one) => (
            <button key={one ?? 'all'} type="button" aria-pressed={kind === one} onClick={() => setKind(one)}>
              {one ? `${KIND_LABEL[one]}s` : 'All'} <span>{one ? sets.filter((set) => set.kind === one).length : sets.length}</span>
            </button>
          ))}
        </div>
      )}
      <ul className={styles.grid}>
        {sets.filter((set) => !kind || set.kind === kind).map(({ id, title, sku, category, price, status, kindText, sheets, picture }) => (
          <li key={id} data-off={status === 'archived' || undefined}>
            <Link to={`/admin/sets/${id}`}>
              <span className={styles.picture}><img src={picture} alt="" loading="lazy" /></span>
              <strong>{title}</strong>
              <span>{kindText}, {category}</span>
              <span>{sku}, {sheets}</span>
              <span className={styles.status}>{status !== 'published' && `${STATUS_LABEL[status]}, `}{price === null ? 'no price yet' : formatRupees(price)}</span>
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}
