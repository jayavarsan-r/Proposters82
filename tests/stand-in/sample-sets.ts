import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { KEYS } from './server';
import type { Database } from './database';

/**
 * One made-up split poster in the live shop, published before the build like the owner's own. Its picture is a room of ours.
 * The tests also get `others`, which fill the list so far that it does not show all of them at once.
 */
export async function addSampleSet(url: string, { db }: Database, others = 0): Promise<void> {
  const picture = randomUUID();
  const file = readFileSync('assets/rooms/desk-small.webp');
  for (const width of [400, 800, 1600]) {
    const answer = await fetch(`${url}/storage/v1/object/design-pictures/${picture}/${width}.webp`, { method: 'POST', headers: { apikey: KEYS.secret, 'Content-Type': 'image/webp' }, body: file });
    if (!answer.ok) throw new Error(`The picture of the sample set was not saved: ${await answer.text()}`);
  }
  const title = 'Sample Harbour - 4 Sheet Split Poster (A4)';
  const pictures = ['', ', wall preview', ', how to place it'].map((what) => ({ picture: `${picture}.webp`, alt: title + what }));
  await db.query(
    `insert into public.bundles (id, kind, slug, sku, title, description, search_words, category, configuration, width, height, a4, pictures, price, status)
     values ($1::uuid, 'split', 'sample-harbour', 'SPL-SAMPLE', $2, 'Made up, for trying the shop out.', '{sample}', 'Travel', '4 sheets (2 x 2)', 42000, 59400, 4, $3::jsonb, 29900, 'published')`,
    [randomUUID(), title, JSON.stringify(pictures)],
  );
  await db.query(
    `insert into public.bundles (id, kind, slug, sku, title, description, search_words, category, configuration, width, height, a3, pictures, price, status)
     select gen_random_uuid(), 'split', 'sample-tide-' || number, 'SPL-SAMPLE-' || number, 'Sample Tide ' || number || ' - 2 Sheet Split Poster (A3)', 'Made up, to fill the list.', '{sample}', 'Nature',
       '2 sheets (1 x 2)', 42000, 59400, 2, $1::jsonb, 18900, 'published'
     from generate_series(101, 100 + $2::integer) as number`,
    [JSON.stringify(pictures.map(({ picture: file, alt }) => ({ picture: file, alt: alt.replace(title, 'Sample Tide') }))), others],
  );
}
