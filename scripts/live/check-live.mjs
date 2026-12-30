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
  ['The WhatsApp number is set', state.whatsapp, 'Add it in the portal, under Settings'],
  ['The stall address is set', state.stall, 'Add it in the portal, under Settings'],
  [state.textsMissing.length === 0 ? 'Every shop text is written' : `Shop texts still empty: ${state.textsMissing.join(', ')}`, state.textsMissing.length === 0, 'Write them in the portal, under Settings, Shop texts. Customers must find them before they order'],
  [`${state.owners} on the owner list`, state.owners > 0, 'npm run add-owner'],
  ['Strangers cannot make a login', signUp.body?.disable_signup === true, 'Supabase, Authentication, Sign In / Providers: turn off "Allow new users to sign up"'],
  ['Visitors cannot read orders', (await refused('/rest/v1/orders?select=*')) && (await refused('/rest/v1/event_counts?select=*')) && (await refused('/rest/v1/assets?select=*')), 'Run the migrations again. Do not open the shop'],
  ['The photo store is private', state.photoStorePrivate === true, 'Supabase, Storage, customer-photos: turn off "Public bucket"'],
  ['The backups are private', state.backupsPrivate === true, 'Supabase, Storage, backups: turn off "Public bucket"'],
  ['Pictures of new designs are public', state.picturesPublic === true, 'Supabase, Storage, design-pictures: turn on "Public bucket"'],
  ['The daily job has a long secret', (process.env.CRON_SECRET ?? '').length >= 16, 'Make one with: openssl rand -hex 32. Then set CRON_SECRET'],
  ['The Turnstile secret works', robot !== null && !robot['error-codes']?.some((code) => code.includes('secret')), 'Check TURNSTILE_SECRET_KEY'],
  ['The robot check is a real one', !/^[123]x0{10}/.test(process.env.TURNSTILE_SECRET_KEY ?? ''), 'These are Cloudflare\'s test keys, which let everybody through. Fine for a test alone. Before customers come, make your own widget'],
  [`${Math.round(used / 1024 / 1024)} MB stored. New photos stop at 900 MB`, used < 700 * 1024 * 1024, 'Shorten the deletion times in the portal, under Settings'],
];
for (const [name, good, help] of checks) console.log(good ? `  ok    ${name}` : `  TO DO ${name}\n        ${help}`);
if (checks.some(([, good]) => !good)) process.exit(1);
console.log(state.lastJob ? `The daily job last finished on ${state.lastJob}.` : 'The daily job has not run yet. It starts by itself once the shop is on its host.');
console.log('Everything is ready.');
