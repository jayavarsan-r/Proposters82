/** Loaded before the shop's server in tests: it asks the stand-in, and not Cloudflare, about robots. */
const real = globalThis.fetch;
globalThis.fetch = (input, init) => {
  const url = String(input instanceof Request ? input.url : input);
  const cloudflare = 'https://challenges.cloudflare.com/turnstile/v0';
  return real(url.startsWith(cloudflare) ? url.replace(cloudflare, `${process.env.SUPABASE_URL}/turnstile`) : input, init);
};
