import { useState, type ReactNode } from 'react';
import { data, Link, redirect, useFetcher, type FetcherWithComponents } from 'react-router';
import { z } from 'zod';
import { Act, Field } from '~/components/portal/act';
import { CutPreview } from '~/components/portal/cut-preview';
import styles from '~/components/portal/design-page.module.css';
import { isStored, largePicture, storedPicture } from '~/data/pictures';
import { formatRupees } from '~/domain/money';
import { POSTER_LABEL, POSTER_SIZES, sizesToSell, type PosterSize } from '~/domain/sizes';
import { makePictures, pixelsAcross } from '~/lib/make-pictures';
import { sendPictures, sizesOfFile } from '~/lib/use-new-designs';
import { DESIGN_WORDS, designInput, designSchema, designsSchema, missingParts, STATUS_LABEL, toDatabase, wordsFrom, type DesignInput, type OwnerDesign } from '~/owner/designs';
import { answer, ask, jsonOf, readFields, refuse, tell, type Outcome } from '~/owner/portal.server';
import { requireOwner } from '~/owner/session.server';
import type { Route } from './+types/admin.design';

const pricesSchema = z.object({ rules: z.object({ poster: z.object({ a3: z.int(), a4: z.int(), a6: z.int() }) }) });

export async function loader({ request, params }: Route.LoaderArgs) {
  const owner = await requireOwner(request);
  const id = z.uuid().safeParse(params.id);
  const [design, { collections }, { rules }] = await Promise.all([
    id.success ? ask(owner, designSchema.nullable(), 'read_design', { p_id: id.data }) : null,
    ask(owner, designsSchema.pick({ collections: true }), 'all_designs'),
    ask(owner, pricesSchema, 'all_settings'),
  ]);
  if (!design) throw data('noDesign', { status: 404, headers: owner.headers });
  return data({ design, collections, usual: rules.poster, large: largePicture(design.picture, owner.supabase.pictures.address), store: owner.supabase.pictures.address('') }, { headers: owner.headers });
}

const refusedSchema = z.object({ problem: z.string() }).nullable();
const STATUS_WORDS: Record<string, string> = {
  cutUnchecked: 'Look at the cut line first, then tick the box.',
  unfinished: 'It needs a collection and a description before it can be in the shop.',
  onWall: 'It hangs on a ready wall in the shop. Change that wall first.',
};

export async function action({ request, params }: Route.ActionArgs) {
  const owner = await requireOwner(request);
  const form = await request.formData();
  const what = form.get('do');
  if (what === 'delete') {
    const picture = await ask(owner, z.string().nullable(), 'delete_design', { p_id: z.uuid().parse(params.id) });
    if (picture === null) return refuse(owner, 'A design that was in the shop can only be archived, because old orders show it.');
    // The design is gone. If its pictures stay behind, they only take a little space
    if (isStored(picture)) await owner.supabase.pictures.remove(([400, 800, 1600] as const).map((width) => storedPicture(picture, width))).catch(() => undefined);
    throw redirect('/admin/designs', { headers: owner.headers });
  }
  if (what === 'save' || what === 'publish') {
    const { fields, problem } = readFields(form, { design: jsonOf(designInput) });
    if (problem !== null) return refuse(owner, problem);
    if (fields.design.id !== params.id) return refuse(owner, 'This is another design. Load the page again.');
    const word = await tell(owner, 'save_design', { p_design: toDatabase(fields.design) });
    if (word !== null) return answer(owner, word, DESIGN_WORDS);
  }
  if (what === 'save') return answer(owner, null);
  const to = z.enum(['publish', 'archive', 'draft']).parse(what);
  const refused = await ask(owner, refusedSchema, 'set_design_status', { p_ids: [params.id], p_status: { publish: 'published', archive: 'archived', draft: 'draft' }[to] });
  return refused ? refuse(owner, STATUS_WORDS[refused.problem] ?? 'That did not work.') : answer(owner, null);
}

export default function AdminDesign({ loaderData }: Route.ComponentProps) {
  // Another version of the design is another form. What was said about the last one stays
  const fetcher = useFetcher<Outcome>();
  return <DesignForm key={JSON.stringify(loaderData.design)} fetcher={fetcher} {...loaderData} />;
}

interface DesignFormProps {
  design: OwnerDesign;
  collections: readonly { slug: string; name: string }[];
  usual: Record<PosterSize, number>;
  large: string | null;
  /** The address of the public store. */
  store: string;
  fetcher: FetcherWithComponents<Outcome>;
}

const rupees = (text: string) => (/^\d{1,5}$/.test(text.trim()) && Number(text) > 0 ? Number(text) * 100 : null);

function DesignForm({ design, collections, usual, large, store, fetcher }: DesignFormProps) {
  const busy = fetcher.state !== 'idle';
  const [fields, setFields] = useState({
    title: design.title, titleTamil: design.titleTamil ?? '', sku: design.sku, description: design.description, words: design.searchWords.join(', '),
  });
  const [main, setMain] = useState(design.collections[0] ?? '');
  const [also, setAlso] = useState<ReadonlySet<string>>(new Set(design.collections.slice(1)));
  const [sizes, setSizes] = useState(design.sizes);
  const [files, setFiles] = useState(design.files);
  const [picture, setPicture] = useState({ name: design.picture, wide: design.wide, address: large });
  const [checked, setChecked] = useState(design.cutChecked);
  const [replacing, setReplacing] = useState<string | null>(null);

  // What the file allows. Without a file, only the sizes it has now
  const fits = files.length > 0 ? sizesToSell(files.map((file) => ({ madeFor: file.madeFor, pixels: pixelsAcross(file) }))) : null;
  const possible = POSTER_SIZES.filter((size) => sizes.some((one) => one.size === size) || fits?.sizes.includes(size) || design.sizes.some((one) => one.size === size));
  const input: DesignInput = {
    id: design.id, title: fields.title, titleTamil: fields.titleTamil, sku: fields.sku, description: fields.description, searchWords: wordsFrom(fields.words),
    collections: [main, ...collections.map(({ slug }) => slug).filter((slug) => slug !== main && also.has(slug))].filter(Boolean),
    picture: picture.name, wide: picture.wide, cutChecked: checked, sizes, ...(files !== design.files && { files }),
  };
  const missing = missingParts(input);
  const text = (name: keyof typeof fields) => ({ value: fields[name], onChange: (event: { target: { value: string } }) => setFields({ ...fields, [name]: event.target.value }) });
  const setSize = (size: PosterSize, part: Partial<OwnerDesign['sizes'][number]>) => setSizes(sizes.map((one) => (one.size === size ? { ...one, ...part } : one)));

  async function replace(file: File | undefined) {
    if (!file) return;
    setReplacing('Making the pictures…');
    try {
      const made = await makePictures(file);
      const name = await sendPictures(made);
      const { name: fileName, bytes, sha256, width, height } = made.facts;
      setPicture({ name, wide: made.wide, address: store + storedPicture(name, 1600) });
      setFiles([{ madeFor: made.madeFor, name: fileName, bytes, sha256, width, height }]);
      // The prices stay with their sizes
      setSizes(sizesOfFile(made).map((one) => { const before = sizes.find(({ size }) => size === one.size); return { ...one, price: before?.price ?? null, cost: before?.cost ?? null }; }));
      setChecked(false);
      setReplacing('The new picture is in use once you save.');
    } catch (error) {
      setReplacing((error as Error).message);
    }
  }
  const send = (what: string) => fetcher.submit({ do: what, design: JSON.stringify(input) }, { method: 'post' });
  const isNew = !design.everPublished;

  return (
    <>
      <header className={styles.top}>
        <Link to="/admin/designs" className="text-link">Designs</Link>
        <h1>{design.title}</h1>
        <p><span>{STATUS_LABEL[design.status]}</span> {design.status === 'published' && !design.sheet && <Link to={`/product/${design.slug}`} reloadDocument>See it in the shop</Link>}</p>
      </header>
      <div className={styles.columns}>
        <div className={styles.look}>
          {picture.address && <CutPreview picture={picture.address} sizes={possible.filter((size) => sizes.some((one) => one.size === size))} wide={picture.wide} />}
          <label className={styles.replace}>
            Replace the picture and its print file
            <input type="file" accept="image/png,image/jpeg" disabled={replacing === 'Making the pictures…'} onChange={(event) => replace(event.target.files?.[0])} />
          </label>
          <p role="status">{replacing}</p>
        </div>

        <form className={styles.form} onSubmit={(event) => { event.preventDefault(); send(design.status === 'published' ? 'save' : 'publish'); }}>
          <Field id="title" label="Title">{(field) => <input id={field} {...text('title')} maxLength={80} required />}</Field>
          <Field id="title-tamil" label="Tamil title">{(field) => <input id={field} lang="ta" {...text('titleTamil')} maxLength={80} />}</Field>
          <Field id="description" label="What the picture shows" help="Read aloud to people who cannot see it. “A man in a red shirt walks through smoke.”">
            {(field, about) => <textarea id={field} rows={3} {...text('description')} maxLength={400} aria-describedby={about} />}
          </Field>
          <Field id="main-collection" label="Main collection">
            {(field) => (
              <select id={field} value={main} onChange={(event) => setMain(event.target.value)}>
                <option value="">Choose one</option>
                {collections.map(({ slug, name }) => <option key={slug} value={slug}>{name}</option>)}
              </select>
            )}
          </Field>
          <fieldset className={styles.also}>
            <legend>Also in</legend>
            {collections.filter(({ slug }) => slug !== main).map(({ slug, name }) => (
              <label key={slug}>
                <input type="checkbox" checked={also.has(slug)} onChange={() => { const next = new Set(also); if (!next.delete(slug)) next.add(slug); setAlso(next); }} />
                {name}
              </label>
            ))}
          </fieldset>
          <Field id="words" label="Search words" help="Tamil and English, with a comma between them: rajini, superstar, ரஜினி">{(field, about) => <textarea id={field} rows={2} {...text('words')} aria-describedby={about} />}</Field>
          <Field id="sku" label="Code">{(field) => <input id={field} {...text('sku')} maxLength={40} required />}</Field>

          <fieldset className={styles.sizes}>
            <legend>Sizes and prices</legend>
            <p>Leave the price empty for the usual one.</p>
            {POSTER_SIZES.map((size) => {
              const one = sizes.find((other) => other.size === size);
              return (
                <div key={size}>
                  <label>
                    <input
                      type="checkbox"
                      checked={one !== undefined}
                      disabled={!possible.includes(size)}
                      onChange={() => setSizes(one ? sizes.filter((other) => other !== one) : [...sizes, { size, enlarged: fits?.enlarged.includes(size) ?? design.sizes.find((other) => other.size === size)?.enlarged ?? false, price: null, cost: null }])}
                    />
                    <strong>{POSTER_LABEL[size]}</strong>
                    {!possible.includes(size) ? <span>{files.length > 0 ? 'Too few pixels' : 'Needs its print file'}</span> : one?.enlarged && <span>Enlarged</span>}
                  </label>
                  {one && (
                    <>
                      <Money label={`${POSTER_LABEL[size]} price`} short="Price" placeholder={formatRupees(usual[size])} value={one.price} onChange={(price) => setSize(size, { price })} />
                      <Money label={`${POSTER_LABEL[size]} cost`} short="Costs you" placeholder="₹" value={one.cost} onChange={(cost) => setSize(size, { cost })} />
                    </>
                  )}
                </div>
              );
            })}
          </fieldset>

          {files.length > 0 && (
            <div className={styles.files}>
              {files.map((file) => (
                <div key={file.madeFor}>
                  <span>{file.name}<span>{file.width} × {file.height} px, {Math.round(file.bytes / 1024 / 1024 * 10) / 10} MB</span></span>
                  {files.length === 1 && (
                    <label>
                      Made for
                      <select value={file.madeFor} onChange={(event) => setFiles([{ ...file, madeFor: event.target.value as PosterSize }])}>
                        {POSTER_SIZES.map((size) => <option key={size} value={size}>{POSTER_LABEL[size]}</option>)}
                      </select>
                    </label>
                  )}
                </div>
              ))}
            </div>
          )}

          <div className={styles.end}>
            {isNew && (
              <label className={styles.check}>
                <input type="checkbox" checked={checked} onChange={() => setChecked(!checked)} />
                I looked at the cut line, and the design is fine
              </label>
            )}
            {design.status !== 'published' && missing.length > 0 && <p>It still needs {missing.join(' and ')}.</p>}
            <p role="alert" className={styles.problem}>{busy ? '' : fetcher.data?.problem}</p>
            <div className={styles.buttons}>
              {design.status === 'published' ? <button type="submit" className="button" disabled={busy}>{busy ? 'Saving…' : 'Save'}</button> : (
                <>
                  <button type="submit" className="button" disabled={busy || missing.length > 0 || (isNew && !checked)}>{design.status === 'archived' ? 'Put it back in the shop' : 'Publish'}</button>
                  <button type="button" className="button button-quiet" disabled={busy} onClick={() => send('save')}>{busy ? 'Saving…' : design.status === 'draft' ? 'Save the draft' : 'Save'}</button>
                </>
              )}
            </div>
            <p role="status">{!busy && fetcher.data?.problem === null && 'Saved.'}</p>
          </div>
        </form>
      </div>
      <div className={styles.away}>
        {design.status !== 'archived' && !isNew && <Away what="archive" text="Take it out of the shop">Old orders keep it. You can put it back at any time.</Away>}
        {isNew && <Away what="delete" text="Delete this draft">It was never in the shop, so it goes completely.</Away>}
      </div>
    </>
  );
}

const Away = ({ what, text, children }: { what: string; text: string; children: ReactNode }) => (
  <Act what={what}>{(busy) => <><p>{children}</p><button type="submit" className="button button-quiet" disabled={busy}>{text}</button></>}</Act>
);

function Money({ label, short, placeholder, value, onChange }: { label: string; short: string; placeholder: string; value: number | null; onChange: (value: number | null) => void }) {
  const [typed, setTyped] = useState(value === null ? '' : String(value / 100));
  return (
    <label className={styles.money}>
      <span aria-hidden="true">{short}</span>
      <span className="visually-hidden">{label} in rupees</span>
      <input inputMode="numeric" placeholder={placeholder} value={typed} maxLength={5} onChange={(event) => { setTyped(event.target.value.replace(/\D/g, '')); onChange(rupees(event.target.value.replace(/\D/g, ''))); }} />
    </label>
  );
}
