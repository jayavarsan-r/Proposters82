import { data, Form, Link, redirect } from 'react-router';
import { z } from 'zod';
import styles from '~/components/portal/more.module.css';
import { LeaveIcon, MoneyIcon, SettingsIcon } from '~/components/icons';
import { env } from '~/config/env.server';
import { STORE_FULL, STORE_NEARLY_FULL } from '~/domain/photo-upload';
import { listBackups, saveBackup } from '~/owner/daily.server';
import { answer, ask, refuse } from '~/owner/portal.server';
import { requireOwner } from '~/owner/session.server';
import type { Route } from './+types/admin.more';

const stateSchema = z.object({
  shopChangedAt: z.string(),
  buildAskedAt: z.string().nullable(),
  lastJob: z.object({ at: z.string(), finished: z.boolean(), photos: z.int(), problems: z.array(z.string()) }).nullable(),
});

export async function loader({ request }: Route.LoaderArgs) {
  const owner = await requireOwner(request);
  const [{ lastJob }, used, backups] = await Promise.all([
    ask(owner, stateSchema, 'portal_state'),
    owner.supabase.asServer('storage_used').then((bytes) => z.int().parse(bytes)),
    listBackups(owner.supabase),
  ]);
  return data({ lastJob, used, backups: backups.weekly }, { headers: owner.headers });
}

/** Long enough to start the download, too short to pass the address on */
const LINK_SECONDS = 60;

export async function action({ request }: Route.ActionArgs) {
  const owner = await requireOwner(request);
  const form = await request.formData();
  const what = form.get('do');

  if (what === 'build') {
    if (env.APP_MODE !== 'live' || !env.REBUILD_URL) return refuse(owner, 'This shop has no REBUILD_URL yet. docs/live-setup.md says how to add it.');
    try {
      // Never told to the page or the log: whoever knows this address can start builds
      const started = await fetch(env.REBUILD_URL, { method: 'POST', signal: AbortSignal.timeout(10_000) });
      if (!started.ok) return refuse(owner, 'The host did not start the update. Try again in a few minutes.');
    } catch {
      return refuse(owner, 'The host did not answer. Try again in a few minutes.');
    }
    await owner.supabase.asOwner(owner.token, 'note_build');
    return answer(owner, null);
  }

  if (what === 'backup') {
    // One from the list, or a new one from this moment
    const asked = form.get('name');
    const name = typeof asked === 'string' ? (await listBackups(owner.supabase)).weekly.find((one) => one === asked) : await saveBackup(owner.supabase, 'byHand');
    if (!name) return refuse(owner, 'This backup is not there any more.');
    throw redirect(await owner.supabase.backups.downloadLink(name, LINK_SECONDS), { headers: owner.headers });
  }
  return refuse(owner, 'This page is out of date. Load it again.');
}

const megabytes = (bytes: number) => Math.round(bytes / 1024 / 1024);
const when = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'long', hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Kolkata' });
const dayOf = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });

export default function AdminMore({ loaderData: { lastJob, used, backups } }: Route.ComponentProps) {
  const full = used >= STORE_FULL;
  const nearly = used >= STORE_NEARLY_FULL;
  return (
    <>
      <nav className={styles.menu} aria-label="More">
        <Link to="/admin/money"><MoneyIcon />Money</Link>
        <Link to="/admin/settings"><SettingsIcon />Settings</Link>
      </nav>
      <h1>Storage</h1>
      <div className={styles.parts}>
        <section aria-labelledby="space">
          <h2 id="space">Space</h2>
          <p className={styles.used}><strong>{megabytes(used)} MB</strong> of {megabytes(STORE_FULL)} MB used</p>
          <div className={styles.bar} data-nearly={nearly || undefined}><span style={{ width: `${Math.min(100, (used / STORE_FULL) * 100)}%` }} /></div>
          <p className={nearly ? styles.warning : styles.help}>
            {full ? 'Full: new orders ask for their photos on WhatsApp. '
              : nearly ? 'Nearly full. At 900 MB, new orders ask for their photos on WhatsApp. ' : ''}
            {nearly ? <>Mark finished orders as delivered, or shorten the <Link to="/admin/settings#photos">deletion times</Link>.</> : 'Customer photos, the pictures of new designs and the backups.'}
          </p>
        </section>

        <section aria-labelledby="daily">
          <h2 id="daily">Daily cleanup</h2>
          {!lastJob ? <p>It has not run yet. It starts by itself once the shop is on its host.</p> : (
            <>
              <p>
                Last run on {when.format(new Date(lastJob.at))}: {lastJob.photos === 0 ? 'no photo was due' : `${lastJob.photos} ${lastJob.photos === 1 ? 'photo' : 'photos'} deleted`}.
              </p>
              {!lastJob.finished && <p className={styles.warning}>It did not finish. The next run does the rest.</p>}
              {lastJob.problems.map((problem) => <p key={problem} className={styles.warning}>{problem} The next run tries again.</p>)}
            </>
          )}
        </section>

        <section aria-labelledby="backup">
          <h2 id="backup">Backup</h2>
          <p>Every order, design, wall and setting in one file. It holds your customers’ names, so keep it private. Photos are not in it.</p>
          <Form method="post" reloadDocument>
            <button type="submit" name="do" value="backup" className="button">Download backup</button>
          </Form>
          {backups.length > 0 ? (
            <ul className={styles.copies}>
              {backups.map((name) => (
                <li key={name}>
                  Weekly copy, {dayOf.format(new Date(name.slice(12, 22)))}
                  <Form method="post" reloadDocument>
                    <input type="hidden" name="name" value={name} />
                    <button type="submit" name="do" value="backup">Download<span className="visually-hidden"> the copy of {name.slice(12, 22)}</span></button>
                  </Form>
                </li>
              ))}
            </ul>
          ) : <p className={styles.help}>The daily job also keeps the last four weekly copies here.</p>}
        </section>
      </div>
      <Form method="post" action="/admin/sign-out" className={styles.leave}>
        <button type="submit"><LeaveIcon />Sign out</button>
      </Form>
    </>
  );
}
