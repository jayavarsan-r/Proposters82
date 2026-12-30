/**
 * Reads India Post's list of PIN codes into the database: `npm run import-pins -- list.csv`
 * The file is "All India Pincode Directory" from data.gov.in. It has a line for each post office, with
 * columns for the PIN code and the state.
 */
import { readFileSync } from 'node:fs';
import { readPins } from './read-pins.mjs';
import { call } from './supabase.mjs';

const file = process.argv[2];
if (!file) {
  console.error('Which file? npm run import-pins -- path/to/list.csv');
  process.exit(1);
}
const { pins, shared } = readPins(readFileSync(file, 'utf8'));
const count = Object.keys(pins).length;
const here = Object.values(pins).filter((state) => state === 'Tamil Nadu').length;
// Tamil Nadu has about 2,000 PIN codes. Fewer means half a file, and then real customers are sent away.
if (here < 1500 && !process.argv.includes('--small')) {
  console.error(`Only ${here} PIN codes in Tamil Nadu, out of ${count}. That is not the whole list, so nothing was changed.`);
  process.exit(1);
}
await call('replace_pin_codes', { p_pins: pins });
console.log(`${count} PIN codes are in, ${here} of them in Tamil Nadu. ${shared.length} are shared by two states${shared.length > 0 ? `, such as ${shared.slice(0, 5).join(', ')}` : ''}.`);
