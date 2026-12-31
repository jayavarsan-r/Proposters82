import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { KEYS } from './server';
import type { Database } from './database';

/** One made-up split poster in the live shop, published before the build like the owner's own. Its picture is a room of ours. */
export async function addSampleSet(url: string, { db }: Database): Promise<void> {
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
}
