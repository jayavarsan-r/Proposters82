/**
 * Runs the live shop on this computer, against a stand-in for Supabase with the real migrations, and tests
 * it in a browser. It also goes through the setup scripts, in the order of docs/live-setup.md.
 * `npm run try:live` starts the same shop to look at and runs no tests. With `-- --phone` it is open to
 * phones on this Wi-Fi too, and with `-- --dev` it runs from the source and shows changes at once. Everything
 * in it is gone when it stops.
 */
import { spawn } from 'node:child_process';
import { networkInterfaces } from 'node:os';
import { runnerImport } from 'vite';

const PORT = 3100;
const TRY = process.argv.includes('--try');
const PHONE = process.argv.includes('--phone');
const DEV = process.argv.includes('--dev');
const home = Object.values(networkInterfaces()).flat().find((one) => one?.family === 'IPv4' && !one.internal)?.address;
if (PHONE && !home) throw new Error('This computer is on no network');
const HOST = PHONE ? home : 'localhost';
const load = async (file) => (await runnerImport(file, { configFile: false, logLevel: 'error' })).module;
const [{ openDatabase }, { KEYS, startStandIn }, { addSampleOrders }, { addSampleSet }] = await Promise.all([
  load('./tests/stand-in/database.ts'),
  load('./tests/stand-in/server.ts'),
  load('./tests/stand-in/sample-orders.ts'),
  load('./tests/stand-in/sample-sets.ts'),
]);
const database = await openDatabase();
const standIn = await startStandIn(database, { port: 54329, host: PHONE ? home : '127.0.0.1' });

const env = {
  ...process.env,
  // Loading the stand-in through Vite sets this to "development", and the build below would follow it
  NODE_ENV: DEV ? 'development' : 'production',
  APP_MODE: 'live',
  SITE_URL: `http://${HOST}:${PORT}`,
  SUPABASE_URL: standIn.url,
  SUPABASE_PUBLISHABLE_KEY: KEYS.publishable,
  SUPABASE_SECRET_KEY: KEYS.secret,
  // Cloudflare's own key for trying things out. It lets everybody through.
  TURNSTILE_SITE_KEY: '1x00000000000000000000AA',
  TURNSTILE_SECRET_KEY: 'stand-in',
  CRON_SECRET: 'only for the stand-in',
  REBUILD_URL: `${standIn.url}/stand-in/build`,
  BUILD_DIRECTORY: 'build-live',
  PORT: String(PORT),
  HOST: PHONE ? '0.0.0.0' : 'localhost',
};
const REROUTE = ['--import', './tests/stand-in/reroute.mjs'];

/** Runs a program and answers with its exit code and everything it said. */
function run(args, { input, settings = {}, show = true } = {}) {
  return new Promise((resolve) => {
    const child = spawn(process.execPath, args, { env: { ...env, ...settings }, stdio: ['pipe', 'pipe', 'pipe'] });
    let said = '';
    for (const stream of [child.stdout, child.stderr]) {
      stream.on('data', (text) => {
        said += text;
        if (show) process.stdout.write(text);
      });
    }
    child.stdin.end(input);
    child.on('close', (code) => resolve({ code, said }));
  });
}
const must = async (name, args, options) => {
  const { code, said } = await run(args, { show: false, ...options });
  if (code !== 0) throw new Error(`${name} failed:\n${said.slice(-3000)}`);
  console.log(`ok  ${name}`);
};
const BUILD = ['node_modules/@react-router/dev/bin.js', 'build'];

let server = null;
let exit = 1;
try {
  const unready = await run(['scripts/live/check-live.mjs'], { show: false });
  if (unready.code === 0 || !unready.said.includes('TO DO')) throw new Error('check-live found nothing to do in an empty database');
  await must('fill-database', ['scripts/live/fill-database.mjs']);
  await addSampleSet(standIn.url, database, TRY ? 0 : 60);
  await must('import-pins', ['scripts/live/import-pins.mjs', 'tests/stand-in/pins.csv', '--small']);
  await must('add-owner', ['scripts/live/add-owner.mjs'], { input: 'owner@example.com\nonly for the stand-in\n' });

  if (!DEV) {
    // At the same time: a build without a key must stop, and must say which one
    const [, broken] = await Promise.all([
      must('live build', BUILD),
      run(BUILD, { show: false, settings: { SUPABASE_SECRET_KEY: '', BUILD_DIRECTORY: 'build-live-broken' } }),
    ]);
    if (broken.code === 0 || !broken.said.includes('SUPABASE_SECRET_KEY')) throw new Error('A live build without its secret key did not stop');
    console.log('ok  a live build without a key stops');
  }

  const program = DEV ? ['node_modules/@react-router/dev/bin.js', 'dev', '--port', String(PORT), '--strictPort', '--host', env.HOST] : ['node_modules/@react-router/serve/bin.js', './build-live/server/index.js'];
  server = spawn(process.execPath, [...REROUTE, ...program], { env, stdio: ['ignore', 'ignore', 'inherit'] });
  // A busy computer needs a while
  for (let tries = 0; !(await fetch(env.SITE_URL).then(({ ok }) => ok, () => false)); tries += 1) {
    if (tries === 300) throw new Error('The shop did not start within a minute');
    await new Promise((resolve) => setTimeout(resolve, 200));
  }
  if (TRY) {
    const { rows: [owner] } = await database.db.query('select user_id as sub from public.owners');
    console.log(`ok  ${await addSampleOrders(env.SITE_URL, database, { ...owner, aal: 'aal2' })} made-up orders`);
    console.log(`
The live shop:   ${env.SITE_URL}
Owner portal:    ${env.SITE_URL}/admin
                 owner@example.com, password "only for the stand-in"
6-digit code:    ${standIn.url}/stand-in/code shows it. Reload for a new one. No app needed.
PIN codes:       600001 and 641001 in Tamil Nadu, 605001 and 560001 outside it
WhatsApp number: the shop's own. A message that you send arrives there.
Ctrl+C stops it, and everything in it is gone.`);
    await new Promise((resolve) => ['SIGINT', 'SIGTERM'].forEach((signal) => process.once(signal, resolve)));
    exit = 0;
  } else {
    exit = (await run(['node_modules/@playwright/test/cli.js', 'test', '-c', 'playwright.live.config.ts', ...process.argv.slice(2)])).code;
  }
} catch (error) {
  console.error(error);
} finally {
  server?.kill();
  await standIn.close();
}
process.exit(exit);
