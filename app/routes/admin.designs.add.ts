import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { storedPicture } from '~/data/pictures';
import { mayTakePhotos } from '~/domain/photo-upload';
import { DESIGN_WORDS, designInput, PICTURE_WIDTHS, toDatabase } from '~/owner/designs';
import { tell } from '~/owner/portal.server';
import { requireOwner } from '~/owner/session.server';
import type { Route } from './+types/admin.designs.add';

const bodySchema = z.discriminatedUnion('do', [
  z.object({ do: z.literal('start'), type: z.enum(['webp', 'jpg']) }),
  z.object({ do: z.literal('save'), design: designInput }),
]);

/** More than the three web copies of a design ever take. */
const THREE_PICTURES = 2 * 1024 * 1024;

/** For adding many designs at once: addresses for the pictures of one, then the design itself. */
export async function action({ request }: Route.ActionArgs) {
  const owner = await requireOwner(request);
  const { headers, supabase } = owner;
  const reply = (answer: object) => Response.json(answer, { headers: { ...headers, 'Cache-Control': 'no-store' } });
  const body = bodySchema.safeParse(await request.json().catch(() => null));
  if (!body.success) return reply({ problem: body.error.issues[0]?.message ?? 'Something is missing.' });
  if (body.data.do === 'start') {
    if (!mayTakePhotos(z.int().parse(await supabase.asServer('storage_used')), THREE_PICTURES)) return reply({ problem: 'The store is full. See Storage for what to do.' });
    const picture = `${randomUUID()}.${body.data.type}`;
    const links = await Promise.all(PICTURE_WIDTHS.map((width) => supabase.pictures.uploadLink(storedPicture(picture, width))));
    return reply({ picture, links, keep: supabase.pictures.cacheControl });
  }
  const word = await tell(owner, 'save_design', { p_design: toDatabase(body.data.design) });
  return reply({ problem: word && (DESIGN_WORDS[word as keyof typeof DESIGN_WORDS] ?? 'It could not be saved.') });
}
