import { useState } from 'react';
import { data, Link } from 'react-router';
import { z } from 'zod';
import { Act, Rupees } from '~/components/portal/act';
import { ShopTabs } from '~/components/portal/frame';
import styles from '~/components/portal/sets.module.css';
import { bundlePictures, bundleSchema } from '~/data/bundles';
import { formatRupees } from '~/domain/money';
import { KIND_LABEL, kindOf, sheetsText } from '~/domain/sets';
import { STATUS_LABEL, wordsFrom } from '~/owner/designs';
import { answer, ask, jsonOf, maybeRupees, readFields, refuse, tell } from '~/owner/portal.server';
import { requireOwner } from '~/owner/session.server';
import type { Route } from './+types/admin.sets';

export async function loader({ request }: Route.LoaderArgs) {
  const owner = await requireOwner(request);
  const bundles = await ask(owner, z.array(bundleSchema), 'all_bundles');
  return data(
    {
      sets: bundles.map(({ id, kind, tier, title, sku, category, sheets, pictures, price, status }) => ({
        id, kind, title, sku, category, price, status, kindText: kindOf({ kind, tier }), sheets: sheetsText({ sheets }),
        picture: bundlePictures(pictures.slice(0, 1), owner.supabase.pictures.address)[0]!.small,
      })),
    },
    { headers: owner.headers },
  );
}

const WORDS = { noPrice: 'Give it a price first.', inShop: 'It is in the shop, so it needs a price.' };

/** Here for many sets, and on the page of one. */
export async function action({ request }: Route.ActionArgs) {
  const owner = await requireOwner(request);
  const form = await request.formData();
  const ids = jsonOf(z.array(z.uuid()).min(1));
  if (form.get('do') === 'price') {
    const { fields, problem } = readFields(form, { ids, price: maybeRupees });
    if (problem !== null) return refuse(owner, problem);
    if (fields.price === 0) return refuse(owner, 'Type a price above ₹0.');
    return answer(owner, await tell(owner, 'price_bundles', { p_ids: fields.ids, p_price: fields.price }), WORDS);
  }
  if (form.get('do') === 'words') {
    const { fields, problem } = readFields(form, {
      id: z.uuid(), title: z.string().trim().min(1, 'Give it a name.').max(120), description: z.string().trim().min(1, 'Say what the picture shows.').max(600), words: z.string().max(600),
    });
    if (problem !== null) return refuse(owner, problem);
    return answer(owner, await tell(owner, 'save_bundle_words', { p_id: fields.id, p_title: fields.title, p_description: fields.description, p_search_words: wordsFrom(fields.words) }));
  }
  const { fields, problem } = readFields(form, { ids, do: z.enum(['published', 'archived', 'draft']) });
  if (problem !== null) return refuse(owner, problem);
  return answer(owner, await tell(owner, 'set_bundle_status', { p_ids: fields.ids, p_status: fields.do }), WORDS);
}

type Shown = Route.ComponentProps['loaderData']['sets'][number];
const KINDS = [null, 'split', 'collection'] as const;

export default function AdminSets({ loaderData: { sets } }: Route.ComponentProps) {
  const [kind, setKind] = useState<(typeof KINDS)[number]>(null);
  const shown = sets.filter((set) => !kind || set.kind === kind);
  const ready = shown.filter(({ status, price }) => status === 'draft' && price !== null);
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
      {shown.length > 0 && <Prices sets={shown} />}
      {ready.length > 0 && (
        <Act what="published" className={styles.publish}>
          {(busy) => (
            <>
              <input type="hidden" name="ids" value={JSON.stringify(ready.map(({ id }) => id))} />
              <button type="submit" className="button" disabled={busy}>{ready.length === 1 ? 'Publish the draft with a price' : `Publish all ${ready.length} drafts with a price`}</button>
            </>
          )}
        </Act>
      )}
      <ul className={styles.grid}>
        {shown.map(({ id, title, sku, category, price, status, kindText, sheets, picture }) => (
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

/** Sets of the same make cost the same, so one line prices them all. */
function Prices({ sets }: { sets: readonly Shown[] }) {
  const makes = new Map<string, Shown[]>();
  for (const set of sets) {
    const make = `${set.kindText}: ${set.sheets}`;
    makes.set(make, [...(makes.get(make) ?? []), set]);
  }
  return (
    <details className={styles.prices}>
      <summary>Prices by size</summary>
      <ul>
        {[...makes].toSorted(([a], [b]) => a.localeCompare(b, 'en', { numeric: true })).map(([make, same]) => {
          const prices = [...new Set(same.map(({ price }) => price))];
          const key = same[0]!.id;
          return (
            <li key={`${make} ${prices.join()}`}>
              <Act what="price" done="Saved." className={styles.price}>
                {(busy) => (
                  <>
                    <input type="hidden" name="ids" value={JSON.stringify(same.map(({ id }) => id))} />
                    <Rupees id={`price-${key}`} name="price" label={make} help={`${same.length} ${same.length === 1 ? 'set' : 'sets'}${prices.length > 1 ? ', with different prices now' : ''}`} value={prices.length === 1 ? prices[0]! : null} />
                    <button type="submit" className="button button-quiet" disabled={busy} aria-label={`Save the price of ${make}`}>Save</button>
                  </>
                )}
              </Act>
            </li>
          );
        })}
      </ul>
    </details>
  );
}
