import { env } from '~/config/env.server';
import { shopData } from '~/data/index.server';
import { liveShopData } from '~/data/live';
import { connectSupabase } from '~/supabase/client.server';
import { finishCheckout, startCheckout } from './checkout.server';
import { mayGoOn } from './limits.server';
import { prepareOrder } from './prepare.server';
import { isHuman } from './robot-check.server';

/** Bags are small. Anything bigger is not one of ours. */
const MOST_BYTES = 100_000;
const ONE_ORDER = Number.POSITIVE_INFINITY;

const TOO_OFTEN = { status: 'refused', message: 'That was a lot of tries. Wait ten minutes, then try again.' };

/** Answers both order addresses. The demo checks an order and stops there. */
export async function answerOrder(request: Request, step: 'order' | 'finish'): Promise<Response> {
  if (request.method !== 'POST') return new Response(null, { status: 405, headers: { Allow: 'POST' } });
  const body = await request.text();
  if (body.length > MOST_BYTES) return new Response(null, { status: 413 });
  let input: unknown = null;
  try {
    input = JSON.parse(body);
  } catch {
    // The checks refuse null with a message the customer can read.
  }
  const answer = (value: unknown, status = 200) =>
    Response.json(value, { status, headers: { 'Cache-Control': 'no-store' } });

  if (env.APP_MODE === 'demo') {
    return step === 'order' ? answer(await prepareOrder(input, shopData)) : new Response(null, { status: 404 });
  }
  const supabase = connectSupabase(env);
  if (!(await mayGoOn(step, request, supabase, env))) return answer(TOO_OFTEN, 429);
  const shop = liveShopData(supabase, ONE_ORDER);
  const secret = env.TURNSTILE_SECRET_KEY;
  return answer(
    step === 'order'
      ? await startCheckout(input, { supabase, shop, isHuman: (token) => isHuman(token, secret) })
      : await finishCheckout(input, { supabase, shop }),
  );
}
