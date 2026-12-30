import { z } from 'zod';

/** An address without a slash at its end */
const siteUrl = z.url({ protocol: /^https?$/ }).transform((url) => url.replace(/\/+$/, ''));
const key = z.string().min(1);
/** The two Supabase keys look alike. This keeps the secret one out of the wrong place. */
const supabaseKey = (kind: 'publishable' | 'secret') => z.string().regex(new RegExp(`^sb_${kind}_.+`));

const envSchema = z.discriminatedUnion('APP_MODE', [
  z.object({ APP_MODE: z.literal('demo'), SITE_URL: siteUrl }),
  z.object({
    APP_MODE: z.literal('live'),
    SITE_URL: siteUrl,
    // Supabase also shows it with /rest/v1/ at its end
    SUPABASE_URL: siteUrl.transform((url) => new URL(url).origin),
    SUPABASE_PUBLISHABLE_KEY: supabaseKey('publishable'),
    SUPABASE_SECRET_KEY: supabaseKey('secret'),
    TURNSTILE_SITE_KEY: key,
    TURNSTILE_SECRET_KEY: key,
    // A short one could be guessed, and it starts a job that deletes photos
    CRON_SECRET: z.string().min(16),
    // The address that starts a new build at the host. Whoever knows it can start one, so it is a secret too.
    REBUILD_URL: z.preprocess((value) => value || undefined, z.url({ protocol: /^https?$/ }).optional()),
  }),
]);

export type Env = z.infer<typeof envSchema>;
export type LiveEnv = Extract<Env, { APP_MODE: 'live' }>;

/** Names every missing or wrong setting at once. Never prints a value, because some are secret. */
export function parseEnv(source: Record<string, string | undefined>): Env {
  const result = envSchema.safeParse(source);
  if (result.success) return result.data;
  const names = new Set(result.error.issues.map((issue) => String(issue.path[0])));
  // Without a mode the check stops there, but every mode needs an address
  if (!siteUrl.safeParse(source.SITE_URL).success) names.add('SITE_URL');
  throw new Error(
    `These settings are missing or wrong: ${[...names].join(', ')}. See .env.example for what each one is.`,
  );
}
