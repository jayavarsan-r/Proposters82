/**
 * Puts the shop's designs, walls and prices into the database. Adds what is missing and changes nothing
 * that is there, so it can be run again after new designs came.
 */
import { runnerImport } from 'vite';
import { call } from './supabase.mjs';

const load = async (file) => (await runnerImport(file, { configFile: false, resolve: { tsconfigPaths: true }, logLevel: 'error' })).module;
const [{ demoCollections, demoDesigns }, { demoRules, demoWalls, SHOP_WHATSAPP }] = await Promise.all([
  load('./app/data/demo/catalogue.ts'),
  load('./app/data/demo/shop.ts'),
]);
const added = await call('add_catalogue', {
  p_catalogue: { collections: demoCollections, products: demoDesigns, walls: demoWalls, rules: demoRules, whatsappNumber: SHOP_WHATSAPP },
});
console.log(`Added ${added.products} of ${demoDesigns.length} designs and ${added.walls} of ${demoWalls.length} walls and packs. The rest was there already.`);
