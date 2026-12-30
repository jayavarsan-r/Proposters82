import { z } from 'zod';

const CHECK = 'https://challenges.cloudflare.com/turnstile/v0/siteverify';

/** Asks Cloudflare whether this token is real and unused. */
export async function isHuman(token: string, secret: string): Promise<boolean> {
  if (token === '') return false;
  const response = await fetch(CHECK, {
    method: 'POST',
    body: new URLSearchParams({ secret, response: token }),
    signal: AbortSignal.timeout(10_000),
  });
  return z.object({ success: z.boolean() }).parse(await response.json()).success;
}
