/** Puts a backup from the portal into a new, empty shop: `npm run restore-backup -- pro-posters-2027-01-04.json` */
import { readFile } from 'node:fs/promises';
import { call } from './supabase.mjs';

const file = process.argv[2];
if (!file) {
  console.error('Name the file: npm run restore-backup -- path/to/pro-posters-2027-01-04.json');
  process.exit(1);
}
let backup;
try {
  backup = JSON.parse(await readFile(file, 'utf8'));
} catch (error) {
  console.error(`This file cannot be read: ${error.message}`);
  process.exit(1);
}
if (backup.shop !== 'Pro Posters') {
  console.error('This is not a backup of this shop. Nothing was changed.');
  process.exit(1);
}
// The database refuses when it already has orders, so a working shop cannot be overwritten
const counts = await call('restore_backup', { p_backup: backup });
console.log(`Restored the copy of ${backup.madeAt}:`);
for (const [table, rows] of Object.entries(counts)) console.log(`  ${String(rows).padStart(6)} ${table.replaceAll('_', ' ')}`);
console.log('Photos are not in a backup. Next: npm run import-pins, npm run add-owner, npm run check-live.');
