import { data, Outlet, type ShouldRevalidateFunctionArgs } from 'react-router';
import { z } from 'zod';
import { PortalFrame } from '~/components/portal/frame';
import { env } from '~/config/env.server';
import { ask } from '~/owner/portal.server';
import { requireOwner } from '~/owner/session.server';
import type { Route } from './+types/admin.portal';

const stateSchema = z.object({ shopChangedAt: z.string(), buildAskedAt: z.string().nullable() });
/** A build takes two or three minutes. After this long it has probably failed. */
const LONGEST_BUILD = 10 * 60_000;

export async function loader({ request }: Route.LoaderArgs) {
  const owner = await requireOwner(request);
  const { shopChangedAt, buildAskedAt } = await ask(owner, stateSchema, 'portal_state');
  const asked = buildAskedAt ? Date.parse(buildAskedAt) : 0;
  const changed = Date.parse(shopChangedAt);
  const shop =
    changed < Date.parse(__BUILT_AT__) ? 'fresh'
    : asked > changed && Date.now() - asked < LONGEST_BUILD ? 'building'
    : 'changed';
  return data({ shop: shop as 'fresh' | 'building' | 'changed', mayBuild: env.APP_MODE === 'live' && env.REBUILD_URL !== undefined }, { headers: owner.headers });
}

/** Only an action changes what the menu shows, not going from page to page. */
export const shouldRevalidate = ({ formMethod }: ShouldRevalidateFunctionArgs) => formMethod !== undefined && formMethod !== 'GET';

export default function Portal({ loaderData }: Route.ComponentProps) {
  return (
    <PortalFrame {...loaderData}>
      <Outlet />
    </PortalFrame>
  );
}
