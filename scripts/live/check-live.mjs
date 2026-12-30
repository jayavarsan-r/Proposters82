/** Looks whether the live shop is ready for real orders, and whether private things are private. */
import { ask, call } from './supabase.mjs';

const state = await call('setup_state');
const used = await call('storage_used');
const refused = async (path) => {
  const { ok, body } = await ask(path, { key: 'publishable', method: 'GET' });
  return !ok || (Array.isArray(body) && body.length === 0);
};
const catalogue = await ask('/rest/v1/rpc/shop_catalogue', { key: 'publishable', body: {} });
const signUp = await ask('/auth/v1/settings', { key: 'publishable', method: 'GET' });
const robot = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
  method: 'POST',
  body: new URLSearchParams({ secret: process.env.TURNSTILE_SECRET_KEY ?? '', response: 'none' }),
}).then((response) => response.json(), () => null);

const checks = [
  [`${state.designs} designs and ${state.walls} walls are published`, state.designs > 0 && state.walls > 0, 'npm run fill-database'],
  ['Visitors can read them', catalogue.ok && catalogue.body.products.length === state.designs, 'Check SUPABASE_PUBLISHABLE_KEY'],
  [`${state.pins} PIN codes, ${state.pinsInTamilNadu} in Tamil Nadu`, state.pinsInTamilNadu >= 1500, 'npm run import-pins -- list.csv'],
  ['The WhatsApp number is set', state.whatsapp, 'Supabase, Table Editor, settings, whatsapp_number: digits only, such as 919876543210'],
  [`${state.owners} on the owner list`, state.owners > 0, 'npm run add-owner'],
  ['Strangers cannot make a login', signUp.body?.disable_signup === true, 'Supabase, Authentication, Sign In / Providers: turn off "Allow new users to sign up"'],
  ['Visitors cannot read orders', (await refused('/rest/v1/orders?select=*')) && (await refused('/rest/v1/assets?select=*')), 'Run the migrations again. Do not open the shop'],
  ['The photo store is private', state.photoStorePrivate === true, 'Supabase, Storage, customer-photos: turn off "Public bucket"'],
  ['The Turnstile secret works', robot !== null && !robot['error-codes']?.some((code) => code.includes('secret')), 'Check TURNSTILE_SECRET_KEY'],
  [`${Math.round(used / 1024 / 1024)} MB of photos stored. New ones stop at 900 MB`, used < 700 * 1024 * 1024, 'Delete old photos'],
];
for (const [name, good, help] of checks) console.log(good ? `  ok    ${name}` : `  TO DO ${name}\n        ${help}`);
if (checks.some(([, good]) => !good)) process.exit(1);
console.log('Everything is ready.');
