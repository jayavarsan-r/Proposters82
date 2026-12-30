import { env } from '~/config/env.server';
import { knowsSecret, runDailyJob } from '~/owner/daily.server';
import { connectSupabase } from '~/supabase/client.server';
import type { Route } from './+types/api.daily';

const reply = (body: object, status: number) => Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } });

/** The host calls this once a day, with the secret in a header. Everybody else is refused. */
export async function loader({ request }: Route.LoaderArgs) {
  if (env.APP_MODE !== 'live') return reply({ problem: 'The demo has no daily job.' }, 404);
  if (!knowsSecret(request.headers.get('Authorization'), env.CRON_SECRET)) return reply({ problem: 'Refused.' }, 401);
  const result = await runDailyJob(connectSupabase(env), { builtAt: __BUILT_AT__, rebuildUrl: env.REBUILD_URL });
  // An error status shows up in the host's list of runs
  return reply(result, result.problems.length > 0 ? 500 : 200);
}
