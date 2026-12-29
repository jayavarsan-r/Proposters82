import { shopData } from '~/data/index.server';
import { prepareOrder } from '~/orders/prepare.server';
import type { Route } from './+types/api.orders';

/** Bags are small. Anything bigger is not one of ours. */
const MOST_BYTES = 100_000;

export async function action({ request }: Route.ActionArgs) {
  if (request.method !== 'POST') return new Response(null, { status: 405, headers: { Allow: 'POST' } });
  const body = await request.text();
  if (body.length > MOST_BYTES) return new Response(null, { status: 413 });
  let input: unknown = null;
  try {
    input = JSON.parse(body);
  } catch {
    // prepareOrder refuses null with a message the customer can read.
  }
  return Response.json(await prepareOrder(input, shopData), { headers: { 'Cache-Control': 'no-store' } });
}

export function loader() {
  return new Response(null, { status: 405, headers: { Allow: 'POST' } });
}
