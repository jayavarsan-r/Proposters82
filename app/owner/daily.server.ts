import { createHash, timingSafeEqual } from 'node:crypto';
import { z } from 'zod';
import type { Supabase } from '~/supabase/client.server';
import { todayInIndia } from '~/lib/today';

/** Whether the caller knows the secret. Both are hashed first, so that they are equally long. */
export function knowsSecret(header: string | null, secret: string): boolean {
  const hash = (text: string) => createHash('sha256').update(text).digest();
  return timingSafeEqual(hash(header ?? ''), hash(`Bearer ${secret}`));
}

const AT_ONCE = 200;
/** A host stops a function after a while. What is left over goes the next day. */
const LONGEST = 40_000;
const WEEKLY = /^pro-posters-\d{4}-\d{2}-\d{2}\.json$/;
const BY_HAND = /^pro-posters-.*-by-hand\.json$/;
const COPIES_KEPT = 4;
const listOfPaths = z.array(z.string());

/** The weekly copies, newest first, and the one from the button. */
export async function listBackups(supabase: Supabase) {
  const names = (await supabase.backups.list()).sort().reverse();
  return { weekly: names.filter((name) => WEEKLY.test(name)), byHand: names.filter((name) => BY_HAND.test(name)) };
}

/** Puts a copy of all orders and products into the private store, and answers with its name. */
export async function saveBackup(supabase: Supabase, how: 'weekly' | 'byHand'): Promise<string> {
  const name = `pro-posters-${todayInIndia()}${how === 'byHand' ? '-by-hand' : ''}.json`;
  await supabase.backups.save(name, await supabase.asServer('make_backup'));
  // Only once the new one is there
  const kept = await listBackups(supabase);
  await supabase.backups.remove(how === 'weekly' ? kept.weekly.slice(COPIES_KEPT) : kept.byHand.filter((other) => other !== name));
  return name;
}

async function deletePhotos(supabase: Supabase, until: number): Promise<number> {
  let deleted = 0;
  let before = '';
  while (Date.now() < until) {
    const paths = listOfPaths.parse(await supabase.asServer('photos_to_delete', { p_most: AT_ONCE }));
    if (paths.length === 0) break;
    if (paths.join() === before) throw new Error('The store kept photos that it was asked to delete');
    before = paths.join();
    // The files first: if something fails in between, the next run finds the same list and tries again
    await supabase.photos.remove(paths);
    await supabase.asServer('note_deleted', { p_paths: paths });
    deleted += paths.length;
  }
  return deleted;
}

/** Asks the host for a new build of the shop. The address is a secret, so no error may hold it. */
export async function askForBuild(address: string): Promise<boolean> {
  try {
    return (await fetch(address, { method: 'POST', signal: AbortSignal.timeout(10_000) })).ok;
  } catch {
    return false;
  }
}

export interface DailyResult {
  photosDeleted: number;
  backup: string | null;
  /** Whether it started a build, for changes that the owner did not send to the shop. */
  built: boolean;
  problems: string[];
}

interface ShopBuild {
  /** When the running shop was built. */
  builtAt: string;
  rebuildUrl: string | undefined;
}

/**
 * Deletes photos that are no longer needed and makes the weekly backup. A step that fails does not stop
 * the others, and is written down for the portal. Running it twice does no harm.
 */
export async function runDailyJob(supabase: Supabase, { builtAt, rebuildUrl }: ShopBuild): Promise<DailyResult> {
  const { run, backupDue, shopChangedAt } = z.object({ run: z.int(), backupDue: z.boolean(), shopChangedAt: z.string() }).parse(await supabase.asServer('start_job'));
  const problems: string[] = [];
  const step = async <Value>(problem: string, work: () => Promise<Value>, otherwise: Value): Promise<Value> => {
    try {
      return await work();
    } catch (error) {
      problems.push(problem);
      console.error(`Daily job: ${problem}`, error);
      return otherwise;
    }
  };
  const photosDeleted = await step('Some photos could not be deleted.', () => deletePhotos(supabase, Date.now() + LONGEST), 0);
  await step('Old order attempts could not be cleared.', () => supabase.asServer('tidy_up'), null);
  const backup = backupDue ? await step('The weekly backup could not be made.', () => saveBackup(supabase, 'weekly'), null) : null;
  const buildDue = rebuildUrl !== undefined && Date.parse(shopChangedAt) > Date.parse(builtAt);
  const built = buildDue && (await step('The shop could not be updated.', async () => {
    if (!(await askForBuild(rebuildUrl))) throw new Error('The host did not start the build');
    await supabase.asServer('note_build_by_job');
    return true;
  }, false));
  await supabase.asServer('finish_job', { p_run: run, p_photos: photosDeleted, p_backup: backup, p_problems: problems });
  return { photosDeleted, backup, built, problems };
}
