import { useState } from 'react';
import { data, Link, redirect, useFetcher } from 'react-router';
import { z } from 'zod';
import { Act, Field, Rupees } from '~/components/portal/act';
import styles from '~/components/portal/walls.module.css';
import { WallEditor } from '~/components/wall-editor';
import { env } from '~/config/env.server';
import { freeSet, sizesOf } from '~/domain/arrange';
import { hangs } from '~/domain/catalogue';
import { formatRupees } from '~/domain/money';
import { whatsappShareLink } from '~/domain/order-message';
import { priceWall, type ShopRules } from '~/domain/pricing';
import { readRows } from '~/domain/tidy';
import { EMPTY_WALL } from '~/domain/walls';
import { newUuid } from '~/lib/new-id';
import { findDesign } from '~/lib/own-photos';
import { startingWall, wallLink, type WallState } from '~/lib/wall-link';
import { designsSchema } from '~/owner/designs';
import { answer, ask, jsonOf, readFields, refuse, someRupees, tell, type Outcome } from '~/owner/portal.server';
import { requireOwner } from '~/owner/session.server';
import { rulesOnlySchema } from '~/owner/settings';
import { ownerWallSchema, toProducts, toTemplate, wallDraftSchema, workOf, type OwnerWall, type WallDraft } from '~/owner/walls';
import type { Route } from './+types/admin.wall';

export async function loader({ request, params }: Route.LoaderArgs) {
  const owner = await requireOwner(request);
  const [walls, { collections, designs }, { rules }] = await Promise.all([ask(owner, z.array(ownerWallSchema), 'all_walls'), ask(owner, designsSchema, 'all_designs'), ask(owner, rulesOnlySchema, 'all_settings')]);
  const wall = params.id === 'new' ? null : walls.find(({ id }) => id === params.id);
  if (wall === undefined) throw data('noWall', { status: 404, headers: owner.headers });
  return data({ wall, collections, products: toProducts(designs, owner.supabase.pictures.address).filter(hangs), rules, siteUrl: env.SITE_URL }, { headers: owner.headers });
}

const WALL_WORDS = {
  codeTaken: 'Another wall has this code.',
  codeFixed: 'People type this code from your Reels, so it cannot change any more.',
};
const notPublished = z.object({ problem: z.string(), titles: z.array(z.string()).optional() }).nullable();

export async function action({ request, params }: Route.ActionArgs) {
  const owner = await requireOwner(request);
  const form = await request.formData();
  const what = form.get('do');
  if (what === 'archive' || what === 'drop') {
    const id = z.uuid().parse(params.id);
    await owner.supabase.asOwner(owner.token, what === 'archive' ? 'archive_wall' : 'drop_wall_draft', { p_id: id });
    if (what === 'archive') throw redirect('/admin/walls', { headers: owner.headers });
    return answer(owner, null);
  }
  const { fields, problem } = readFields(form, {
    id: z.uuid(), code: z.string().trim().toUpperCase().regex(/^[A-Z0-9]{2,20}$/, 'The code is 2 to 20 letters and numbers, without spaces.'),
    name: wallDraftSchema.shape.name, saving: someRupees, theme: z.string(), pack: z.literal('on').optional(),
    wall: jsonOf(wallDraftSchema.pick({ rows: true, defaultGap: true, defaultDesigns: true })),
  });
  if (problem !== null) return refuse(owner, problem);
  const draft: WallDraft = { ...fields.wall, name: fields.name, setSaving: fields.saving, theme: fields.theme || null, pack: fields.pack === 'on' };
  const word = await tell(owner, 'save_wall', { p_id: fields.id, p_code: fields.code, p_draft: draft });
  if (word !== null) return answer(owner, word, WALL_WORDS);
  if (what === 'publish') {
    const refused = await ask(owner, notPublished, 'publish_wall', { p_id: fields.id });
    if (refused) return refuse(owner, refused.titles ? `Saved, but not published: ${refused.titles.join(', ')} ${refused.titles.length === 1 ? 'is' : 'are'} not sold in this size.` : 'This wall is gone. Load the page again.');
  }
  if (params.id !== fields.id) throw redirect(`/admin/walls/${fields.id}`, { headers: owner.headers });
  return answer(owner, null);
}

export default function AdminWall({ loaderData, params }: Route.ComponentProps) {
  return <OwnerWallEditor key={params.id} {...loaderData} />;
}

interface OwnerWallEditorProps {
  wall: OwnerWall | null;
  collections: { slug: string; name: string }[];
  products: ReturnType<typeof toProducts>;
  rules: ShopRules;
  siteUrl: string;
}

function OwnerWallEditor({ wall, collections, products, rules, siteUrl }: OwnerWallEditorProps) {
  const [id] = useState(() => wall?.id ?? newUuid());
  // The wall as it was when this page opened. Saving does not start the studio again
  const [start] = useState(() => (wall ? { ...toTemplate(wall, workOf(wall)), setSaving: 0 } : { ...EMPTY_WALL, name: 'New wall' }));
  const [initial] = useState(() => ({ ...startingWall(start), selected: -1, draft: null }));
  return (
    <>
      <WallEditor
        portal
        wall={start}
        layouts={[]}
        collections={collections}
        rules={rules}
        products={products}
        heading={wall ? workOf(wall).name : 'New wall'}
        lead={<Link to="/admin/walls" className="text-link">All walls</Link>}
        initial={initial}
        onChange={() => {}}
      >
        {(state) => <WallForm id={id} wall={wall} start={start} state={state} collections={collections} products={products} rules={rules} siteUrl={siteUrl} />}
      </WallEditor>
      {wall && (
        <section className={styles.about} aria-label="About this wall">
          <p>
            {wall.status === 'published' ? `Version ${wall.version} is in the shop.` : wall.status === 'draft' ? 'This wall is a draft.' : 'This wall is not in the shop.'}
            {' '}Publishing makes a new version. Older links and orders keep the one they were made with.
          </p>
          <div className={styles.links}>
            {wall.draft && wall.version > 0 && <Act what="drop">{(busy) => <button type="submit" disabled={busy} className="text-link">Forget the changes</button>}</Act>}
          </div>
          {wall.status !== 'archived' && <Act what="archive">{(busy) => <button type="submit" className="button button-quiet" disabled={busy}>{wall.version > 0 ? 'Take it out of the shop' : 'Delete this draft'}</button>}</Act>}
        </section>
      )}
    </>
  );
}

interface WallFormProps extends OwnerWallEditorProps {
  id: string;
  start: Parameters<typeof wallLink>[0];
  state: WallState;
}

/** Everything about the wall that is not on it, and the buttons. */
function WallForm({ id, wall, start, state, collections, products, rules, siteUrl }: WallFormProps) {
  const fetcher = useFetcher<Outcome>();
  const [copied, setCopied] = useState(false);
  const busy = fetcher.state !== 'idle';
  const work = wall && workOf(wall);
  const { designs, gap, free, space } = state;
  // A ready wall is kept as rows, so that it hangs right with every gap and in every shop picture
  const lined = free === null ? { rows: start.rows, designs } : readRows(free, gap);
  const apart = priceWall(EMPTY_WALL, sizesOf(start, free), rules, designs.map((slug) => findDesign(slug, products))).separately;
  const preview = siteUrl + wallLink(EMPTY_WALL, { ...state, selected: -1, free: free ?? freeSet(start, designs, gap, space), tidy: true });
  const reel = wall?.status === 'published' ? `${siteUrl}/wall/${wall.slug}` : null;
  const problem = designs.length > 0 && !lined ? 'These posters were placed by hand. Tap “Tidy up” first: a ready wall has to line up.' : fetcher.data?.problem;

  return (
    <fetcher.Form method="post" className={styles.form}>
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="wall" value={JSON.stringify({ rows: lined?.rows ?? [], defaultGap: gap, defaultDesigns: lined?.designs ?? [] })} />
      <Field id="wall-name" label="Name">{(field) => <input id={field} name="name" defaultValue={work?.name} maxLength={60} required />}</Field>
      <Field id="wall-code" label="Code for Reels">
        {(field) => <input id={field} name="code" defaultValue={wall?.code} maxLength={20} required autoCapitalize="characters" readOnly={(wall?.version ?? 0) > 0} />}
      </Field>
      <Rupees id="wall-saving" name="saving" label="Set saving" value={work?.setSaving || null} />
      <Field id="wall-theme" label="Collection">
        {(field) => (
          <select id={field} name="theme" defaultValue={work?.theme ?? ''}>
            <option value="">None</option>
            {collections.map(({ slug, name }) => <option key={slug} value={slug}>{name}</option>)}
          </select>
        )}
      </Field>
      <label className={styles.check}><input type="checkbox" name="pack" defaultChecked={work?.pack} />Sell it as a combo pack</label>
      <p className={styles.sum}><strong>{formatRupees(apart)}</strong> for the posters one by one, before the saving</p>
      <p role="alert" className={styles.problem}>{busy ? '' : problem}</p>
      <div className={styles.buttons}>
        <button type="submit" name="do" value="publish" className="button" disabled={busy || !lined || designs.length === 0}>{busy ? 'Saving…' : 'Publish'}</button>
        <button type="submit" name="do" value="save" className="button button-quiet" disabled={busy || !lined || designs.length === 0}>Save draft</button>
      </div>
      <p role="status">{!busy && fetcher.data?.problem === null && 'Saved.'}</p>
      {designs.length > 0 && (
        <div className={styles.links}>
          <a href={whatsappShareLink(`Preview: ${preview}`)} target="_blank" rel="noopener noreferrer">Preview on my phone</a>
          {reel && <button type="button" onClick={() => navigator.clipboard.writeText(reel).then(() => setCopied(true), () => setCopied(false))}>{copied ? 'Copied' : 'Copy Reel link'}</button>}
        </div>
      )}
    </fetcher.Form>
  );
}
