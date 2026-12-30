import { useState } from 'react';
import { data } from 'react-router';
import { z } from 'zod';
import { Act } from '~/components/portal/act';
import { ShopTabs } from '~/components/portal/frame';
import styles from '~/components/portal/files.module.css';
import { POSTER_LABEL } from '~/domain/sizes';
import { readFacts } from '~/lib/read-file';
import { designFileSchema, designsSchema, readFileName, type DesignFile } from '~/owner/designs';
import { answer, ask, jsonOf, readFields, refuse } from '~/owner/portal.server';
import { requireOwner } from '~/owner/session.server';
import type { Route } from './+types/admin.files';

export async function loader({ request }: Route.LoaderArgs) {
  const owner = await requireOwner(request);
  const { designs } = await ask(owner, designsSchema, 'all_designs');
  return data(
    {
      designs: designs.filter(({ status }) => status !== 'archived').map(({ slug, title, sizes, files }) => ({
        slug, title, sizes: sizes.map(({ size }) => size), files: files.map(({ madeFor, sha256 }) => ({ madeFor, sha256 })),
      })),
    },
    { headers: owner.headers },
  );
}

const newFile = designFileSchema.extend({ slug: z.string().max(80) });

export async function action({ request }: Route.ActionArgs) {
  const owner = await requireOwner(request);
  const { fields, problem } = readFields(await request.formData(), { files: jsonOf(z.array(newFile).min(1).max(2000)) });
  if (problem !== null) return refuse(owner, problem);
  await ask(owner, z.int(), 'save_print_files', { p_files: fields.files });
  return answer(owner, null);
}

type Found = DesignFile & { slug: string; is: 'new' | 'changed' };

export default function AdminFiles({ loaderData: { designs } }: Route.ComponentProps) {
  const [reading, setReading] = useState<string | null>(null);
  const [found, setFound] = useState<readonly Found[]>([]);
  const [said, setSaid] = useState<readonly string[]>([]);
  const without = designs.filter(({ files }) => files.length === 0);
  const counts = { new: found.filter(({ is }) => is === 'new').length, changed: found.filter(({ is }) => is === 'changed').length };

  async function look(files: readonly File[]) {
    const known = new Map(designs.map((design) => [design.slug, design]));
    const named = files.flatMap((file) => {
      const name = readFileName(file.name);
      return name ? [{ file, ...name, design: known.get(name.slug) }] : [];
    });
    const next: Found[] = [];
    const damaged: string[] = [];
    let same = 0;
    try {
      const mine = named.filter(({ design }) => design);
      for (const [index, { file, slug, madeFor, design }] of mine.entries()) {
        setReading(`Reading ${index + 1} of ${mine.length}…`);
        const facts = await readFacts(file);
        const before = design!.files.find((old) => old.madeFor === madeFor);
        if (!facts) damaged.push(file.name);
        else if (before?.sha256 === facts.sha256) same += 1;
        else next.push({ ...facts, slug, madeFor, is: before ? 'changed' : 'new' });
      }
      const strangers = named.filter(({ design }) => !design).map(({ file }) => file.name);
      setFound(next);
      setSaid([
        ...(named.length === 0 ? ['No file in this folder has a name like smoke.a3.png.'] : []),
        ...(same > 0 ? [`${same} ${same === 1 ? 'file is' : 'files are'} the same as before.`] : []),
        ...(damaged.length > 0 ? [`Not a PNG or JPEG: ${damaged.join(', ')}.`] : []),
        ...(strangers.length > 0 ? [`No design has this name: ${strangers.slice(0, 8).join(', ')}${strangers.length > 8 ? ` and ${strangers.length - 8} more` : ''}.`] : []),
      ]);
    } catch (error) {
      setSaid([(error as Error).message]);
    } finally {
      setReading(null);
    }
  }

  return (
    <>
      <ShopTabs />
      <h1>Print files</h1>
      <p className={styles.intro}>
        The full-size files stay on your computer. The portal keeps their name and fingerprint, so that the print planner finds the right one and refuses a wrong one.
        Name them after the design and its paper: <strong>smoke.a3.png</strong>.
      </p>
      <p className={styles.big}><strong>{designs.length - without.length}</strong> of {designs.length} designs have a print file</p>
      <div className={styles.row}>
        <label className={found.length > 0 ? `button button-quiet ${styles.folder}` : `button ${styles.folder}`}>
          {reading ?? 'Choose your print folder'}
          <input type="file" multiple disabled={reading !== null} {...{ webkitdirectory: '' }} onChange={(event) => { void look([...(event.target.files ?? [])]); event.target.value = ''; }} />
        </label>
        {found.length > 0 && (
          <Act what="save" onDone={() => { setFound([]); setSaid(['Saved.']); }}>
            {(busy) => (
              <>
                <input type="hidden" name="files" value={JSON.stringify(found.map(({ slug, madeFor, name, bytes, sha256, width, height }) => ({ slug, madeFor, name, bytes, sha256, width, height })))} />
                <button type="submit" className="button" disabled={busy}>{busy ? 'Saving…' : `Save ${found.length} ${found.length === 1 ? 'file' : 'files'}`}</button>
              </>
            )}
          </Act>
        )}
      </div>
      <div role="status" className={styles.said}>
        {found.length > 0 && <p>{[counts.new && `${counts.new} new`, counts.changed && `${counts.changed} changed`].filter(Boolean).join(', ')}.</p>}
        {said.map((line) => <p key={line}>{line}</p>)}
      </div>
      {without.length > 0 && (
        <details className={styles.without}>
          <summary>{without.length} {without.length === 1 ? 'design has' : 'designs have'} no print file yet</summary>
          <ul>{without.map(({ slug, title, sizes }) => <li key={slug}>{title}<span>{slug}.{sizes[0]}.png{sizes.length > 1 && `, or ${sizes.slice(1).map((size) => POSTER_LABEL[size]).join(', ')}`}</span></li>)}</ul>
        </details>
      )}
    </>
  );
}
