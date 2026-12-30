import { useMemo, useState } from 'react';
import { data, Link, useRevalidator } from 'react-router';
import { z } from 'zod';
import { Act, Field } from '~/components/portal/act';
import { ShopTabs } from '~/components/portal/frame';
import styles from '~/components/portal/designs.module.css';
import { POSTER_LABEL, POSTER_SIZES } from '~/domain/sizes';
import { useNewDesigns } from '~/lib/use-new-designs';
import { designsSchema, missingParts, STATUS_LABEL, wordsFrom, type OwnerCollection, type OwnerDesign } from '~/owner/designs';
import { answer, ask, jsonOf, pictureAddress, readFields, refuse } from '~/owner/portal.server';
import { requireOwner } from '~/owner/session.server';
import type { Route } from './+types/admin.designs';

export async function loader({ request }: Route.LoaderArgs) {
  const owner = await requireOwner(request);
  const { collections, designs } = await ask(owner, designsSchema, 'all_designs');
  const numbers = designs.flatMap(({ sku }) => Number(/^PP-N-(\d+)$/.exec(sku)?.[1] ?? 0));
  return data(
    { collections, designs: designs.map((design) => ({ ...design, picture: pictureAddress(owner.supabase, design.picture) })), nextNumber: Math.max(0, ...numbers) + 1 },
    { headers: owner.headers },
  );
}

const refusedSchema = z.object({ problem: z.enum(['cutUnchecked', 'unfinished', 'onWall']), titles: z.array(z.string()) }).nullable();
const REFUSED = {
  cutUnchecked: 'Look at the cut lines of these first',
  unfinished: 'These need a collection and a description',
  onWall: 'These hang on a ready wall in the shop. Change that wall first',
};

export async function action({ request }: Route.ActionArgs) {
  const owner = await requireOwner(request);
  const form = await request.formData();
  if (form.get('do') === 'collection') {
    const { fields, problem } = readFields(form, { slug: z.string().max(60), name: z.string().trim().min(1, 'Give the collection a name.').max(60), words: z.string().max(600) });
    if (problem !== null) return refuse(owner, problem);
    await ask(owner, z.string(), 'save_collection', { p_slug: fields.slug || null, p_name: fields.name, p_search_words: wordsFrom(fields.words) });
    return answer(owner, null);
  }
  const { fields, problem } = readFields(form, { ids: jsonOf(z.array(z.uuid()).min(1)), do: z.enum(['published', 'archived', 'draft']) });
  if (problem !== null) return refuse(owner, problem);
  const refused = await ask(owner, refusedSchema, 'set_design_status', { p_ids: fields.ids, p_status: fields.do });
  return refused ? refuse(owner, `${REFUSED[refused.problem]}: ${refused.titles.join(', ')}.`) : answer(owner, null);
}

type Shown = Omit<OwnerDesign, 'picture'> & { picture: string | null };
const A_PAGE = 60;
const STATUSES = ['draft', 'published', 'archived'] as const;

export default function AdminDesigns({ loaderData: { collections, designs, nextNumber } }: Route.ComponentProps) {
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState<OwnerDesign['status'] | null>(null);
  const [most, setMost] = useState(A_PAGE);
  const [chosen, setChosen] = useState<ReadonlySet<string>>(new Set());
  const revalidator = useRevalidator();
  const added = useNewDesigns(nextNumber, () => revalidator.revalidate());

  const found = useMemo(() => {
    const words = search.toLowerCase().split(/\s+/).filter(Boolean);
    const textOf = ({ title, titleTamil, sku, slug, searchWords, collections: its }: Shown) => [title, titleTamil, sku, slug, ...searchWords, ...its].join(' ').toLowerCase();
    return designs.filter((design) => (!status || design.status === status) && words.every((word) => textOf(design).includes(word)));
  }, [designs, search, status]);
  const ids = [...chosen].filter((id) => designs.some((design) => design.id === id));
  const chosenOnes = designs.filter(({ id }) => chosen.has(id));

  return (
    <>
      <ShopTabs />
      <header className={styles.top}>
        <h1>Designs</h1>
        <label className={`button ${styles.add}`}>
          {added.busy ? 'Adding…' : 'Add designs'}
          <input type="file" multiple accept="image/png,image/jpeg" disabled={added.busy} onChange={(event) => { const files = [...(event.target.files ?? [])]; event.target.value = ''; if (files.length > 0) void added.add(files); }} />
        </label>
      </header>

      {added.list.length > 0 && (
        <section aria-label="New designs" className={styles.adding}>
          <p role="status">
            <strong>{added.list.filter(({ state }) => state === 'done').length} of {added.list.length}</strong> {added.busy ? 'added as drafts. The print files stay on your computer.' : 'added as drafts. Open each one to finish it.'}
          </p>
          <ul>
            {added.list.filter(({ state }) => state === 'working' || state === 'failed').map(({ name, state, problem }, index) => (
              <li key={`${name} ${index}`} data-failed={state === 'failed' || undefined}>{name}{problem ? `: ${problem}` : ': making the pictures…'}</li>
            ))}
          </ul>
        </section>
      )}

      <div className={styles.find}>
        <label htmlFor="design-search" className="visually-hidden">Search designs</label>
        <input id="design-search" type="search" placeholder="Title, code or word" value={search} onChange={(event) => { setSearch(event.target.value); setMost(A_PAGE); }} />
        <div role="group" aria-label="Status">
          {[null, ...STATUSES].map((one) => (
            <button key={one ?? 'all'} type="button" aria-pressed={status === one} onClick={() => { setStatus(one); setMost(A_PAGE); }}>
              {one ? STATUS_LABEL[one] : 'All'} <span>{one ? designs.filter((design) => design.status === one).length : designs.length}</span>
            </button>
          ))}
        </div>
      </div>

      <ul className={styles.grid}>
        {found.slice(0, most).map((design) => <DesignCard key={design.id} design={design} chosen={chosen.has(design.id)} onChoose={() => {
          const next = new Set(chosen);
          if (!next.delete(design.id)) next.add(design.id);
          setChosen(next);
        }} />)}
      </ul>
      {found.length === 0 && <p className={styles.none}>No design found.</p>}
      {found.length > most && <button type="button" className="button button-quiet" onClick={() => setMost(most + A_PAGE)}>Show more, {found.length - most} left</button>}

      {ids.length > 0 && (
        <div className={styles.chosen} role="region" aria-label="Chosen designs">
          <p><strong>{ids.length}</strong> chosen</p>
          {STATUSES.filter((to) => (to === 'draft' ? chosenOnes.every((one) => one.status === 'archived' && !one.everPublished) : chosenOnes.some((one) => one.status !== to))).map((to) => (
            <Act key={to} what={to} onDone={() => setChosen(new Set())}>
              {(busy) => <><input type="hidden" name="ids" value={JSON.stringify(ids)} /><button type="submit" disabled={busy}>{to === 'published' ? 'Publish' : to === 'archived' ? 'Archive' : 'Back to draft'}</button></>}
            </Act>
          ))}
          <button type="button" onClick={() => setChosen(new Set())}>Cancel</button>
        </div>
      )}

      <Collections collections={collections} designs={designs} />
    </>
  );
}

function DesignCard({ design, chosen, onChoose }: { design: Shown; chosen: boolean; onChoose: () => void }) {
  const { id, title, sku, picture, status, sizes } = design;
  const missing = status === 'draft' ? missingParts(design) : [];
  return (
    <li className={styles.card} data-chosen={chosen || undefined} data-off={status === 'archived' || undefined}>
      <Link to={`/admin/designs/${id}`}>
        <span className={styles.picture}>{picture && <img src={picture} alt="" loading="lazy" />}</span>
        <strong>{title}</strong>
        <span>{sku}, {POSTER_SIZES.filter((size) => sizes.some((one) => one.size === size)).map((size) => POSTER_LABEL[size]).join(' ')}</span>
        {status !== 'published' && <span className={styles.status}>{STATUS_LABEL[status]}{missing.length > 0 && `, needs ${missing.join(' and ')}`}</span>}
      </Link>
      <label><input type="checkbox" checked={chosen} onChange={onChoose} /><span className="visually-hidden">Choose {title}</span></label>
    </li>
  );
}

function Collections({ collections, designs }: { collections: readonly OwnerCollection[]; designs: readonly Shown[] }) {
  const [adding, setAdding] = useState(false);
  return (
    <details className={styles.collections}>
      <summary>Collections <span>{collections.length}</span></summary>
      <ul>
        {collections.map((collection) => (
          <li key={collection.slug}>
            <CollectionForm collection={collection} />
            <p>{designs.filter((design) => design.collections.includes(collection.slug)).length} designs</p>
          </li>
        ))}
        {adding && <li><CollectionForm onDone={() => setAdding(false)} /></li>}
      </ul>
      {!adding && <button type="button" className="button button-quiet" onClick={() => setAdding(true)}>Add a collection</button>}
    </details>
  );
}

function CollectionForm({ collection, onDone }: { collection?: OwnerCollection; onDone?: () => void }) {
  const id = collection?.slug ?? 'new';
  return (
    <Act what="collection" className={styles.collection} done="Saved." onDone={onDone}>
      {(busy) => (
        <>
          <input type="hidden" name="slug" value={collection?.slug ?? ''} />
          <Field id={`${id}-name`} label="Name">{(field) => <input id={field} name="name" defaultValue={collection?.name} maxLength={60} required />}</Field>
          <Field id={`${id}-words`} label="Search words, Tamil and English">{(field) => <input id={field} name="words" defaultValue={collection?.searchWords.join(', ')} maxLength={600} />}</Field>
          <button type="submit" className="button button-quiet" disabled={busy}>Save</button>
        </>
      )}
    </Act>
  );
}
