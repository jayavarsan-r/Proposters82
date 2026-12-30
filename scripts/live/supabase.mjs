/** What the setup scripts need of Supabase. They read the same settings as the shop, from .env */
const names = ['SUPABASE_URL', 'SUPABASE_PUBLISHABLE_KEY', 'SUPABASE_SECRET_KEY'];
const missing = names.filter((name) => !process.env[name]);
if (missing.length > 0) {
  console.error(`These settings are missing: ${missing.join(', ')}. Copy .env.example to .env and fill them in.`);
  process.exit(1);
}
const address = process.env.SUPABASE_URL.replace(/\/+$/, '');

/** Answers with { ok, status, body }. `key` is 'secret' or 'publishable'. */
export async function ask(path, { key = 'secret', method = 'POST', body } = {}) {
  const response = await fetch(address + path, {
    method,
    headers: {
      apikey: key === 'secret' ? process.env.SUPABASE_SECRET_KEY : process.env.SUPABASE_PUBLISHABLE_KEY,
      ...(body !== undefined && { 'Content-Type': 'application/json' }),
    },
    ...(body !== undefined && { body: JSON.stringify(body) }),
    signal: AbortSignal.timeout(30_000),
  });
  const text = await response.text();
  let answer = null;
  try {
    answer = JSON.parse(text);
  } catch {
    // Not every answer is JSON
  }
  return { ok: response.ok, status: response.status, body: answer };
}

/** Calls a function in the database. Stops the script when that fails. */
export async function call(name, args = {}) {
  const { ok, status, body } = await ask(`/rest/v1/rpc/${name}`, { body: args });
  if (ok) return body;
  console.error(`${name} failed: ${status} ${body?.code ?? ''} ${body?.message ?? ''}`);
  if (status === 404) console.error('Are the migrations in? Run "npx supabase db push" first.');
  process.exit(1);
}
