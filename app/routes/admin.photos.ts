import { z } from 'zod';
import { LARGEST_PHOTO } from '~/domain/photo-file';
import { mayTakePhotos } from '~/domain/photo-upload';
import { lookAt } from '~/orders/checkout.server';
import { ask, tell } from '~/owner/portal.server';
import { requireOwner } from '~/owner/session.server';
import type { Route } from './+types/admin.photos';

const askedSchema = z.discriminatedUnion('do', [
  z.object({ do: z.literal('expect'), place: z.uuid(), bytes: z.int().positive().max(LARGEST_PHOTO), width: z.int().positive().max(20_000), height: z.int().positive().max(20_000) }),
  z.object({ do: z.literal('use'), place: z.uuid(), asset: z.uuid() }),
]);
const placeSchema = z.object({ id: z.string(), path: z.string() }).nullable();
const expectedSchema = z.object({ path: z.string(), bytes: z.int(), width: z.int(), height: z.int() }).nullable();

export type PhotoAnswer = { asset: string; url: string } | { done: true } | { problem: string };

/**
 * A photo that a customer sent on WhatsApp gets into the order here: first a place in the private store, then,
 * once the server has looked at the file, its place on the print. The page sends the file itself.
 */
export async function action({ request }: Route.ActionArgs) {
  const owner = await requireOwner(request);
  const reply = (body: PhotoAnswer, status = 200) => Response.json(body, { status, headers: { ...owner.headers, 'Cache-Control': 'no-store' } });
  const asked = askedSchema.safeParse(await request.json().catch(() => null));
  if (!asked.success) return reply({ problem: 'This photo cannot be used.' }, 400);

  if (asked.data.do === 'expect') {
    const { place, bytes, width, height } = asked.data;
    if (!mayTakePhotos(z.int().parse(await owner.supabase.asServer('storage_used')), bytes)) {
      return reply({ problem: 'The photo store is full. See Storage for what to do.' }, 400);
    }
    const made = await ask(owner, placeSchema, 'expect_photo', { p_place: place, p_bytes: bytes, p_width: width, p_height: height });
    return made ? reply({ asset: made.id, url: await owner.supabase.photos.uploadLink(made.path) }) : reply({ problem: 'This order has changed. Open it again.' }, 400);
  }

  const { asset, place } = asked.data;
  const expected = await ask(owner, expectedSchema, 'read_expected_photo', { p_asset: asset });
  if (!expected) return reply({ problem: 'This order has changed. Open it again.' }, 400);
  if ((await lookAt(expected, owner.supabase)) !== 'good') return reply({ problem: 'The photo did not arrive whole. Try again.' }, 400);
  const word = await tell(owner, 'use_photo', { p_asset: asset, p_place: place });
  return word === null ? reply({ done: true }) : reply({ problem: 'This order has changed. Open it again.' }, 400);
}
