import { z } from 'zod';

const siteUrl = z.url({ protocol: /^https?$/ }).transform((url) => url.replace(/\/+$/, ''));
const key = z.string().min(1);

const envSchema = z.discriminatedUnion('APP_MODE', [
  z.object({ APP_MODE: z.literal('demo'), SITE_URL: siteUrl }),
  z.object({
    APP_MODE: z.literal('live'),
    SITE_URL: siteUrl,
    SUPABASE_URL: z.url(),
    SUPABASE_PUBLISHABLE_KEY: key,
    SUPABASE_SECRET_KEY: key,
    TURNSTILE_SITE_KEY: key,
    TURNSTILE_SECRET_KEY: key,
    CRON_SECRET: key,
  }),
]);

export type Env = z.infer<typeof envSchema>;
export type AppMode = Env['APP_MODE'];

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
