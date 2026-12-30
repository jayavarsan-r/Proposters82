import { data, Form, redirect, useFetcher } from 'react-router';
import { BrandMark } from '~/components/brand-mark';
import styles from '~/components/portal/entrance.module.css';
import { z } from 'zod';
import { mayGoOn } from '~/orders/limits.server';
import { keepSession, openPortal, readVisitor } from '~/owner/session.server';
import { SupabaseError, type Supabase } from '~/supabase/client.server';
import type { Route } from './+types/admin.code';

const userSchema = z.object({
  id: z.string(),
  factors: z.array(z.object({ id: z.string(), factor_type: z.string(), status: z.enum(['verified', 'unverified']) })).default([]),
});
const newFactorSchema = z.object({ id: z.string(), totp: z.object({ qr_code: z.string(), secret: z.string() }) });

async function readApps(supabase: Supabase, token: string) {
  const { id, factors } = userSchema.parse(await supabase.auth('/user', { method: 'GET', token }));
  return { login: id, apps: factors.filter(({ factor_type: type }) => type === 'totp') };
}

async function requireFirstStep(request: Request) {
  const portal = openPortal();
  const { access, token, headers } = await readVisitor(request, portal.supabase);
  if (access === 'owner') throw redirect('/admin', { headers });
  if (access !== 'needsCode') throw redirect('/admin/sign-in', { headers });
  return { ...portal, token, headers };
}

export async function loader({ request }: Route.LoaderArgs) {
  const { supabase, token, headers } = await requireFirstStep(request);
  const { apps } = await readApps(supabase, token);
  return data({ known: apps.some(({ status }) => status === 'verified') }, { headers });
}

/** `connect` starts with a new authenticator app. `code` ends either way: with six digits. */
export async function action({ request }: Route.ActionArgs) {
  const { supabase, env, token, headers } = await requireFirstStep(request);
  const form = await request.formData();
  const { login, apps } = await readApps(supabase, token);

  if (form.get('step') === 'connect') {
    // Otherwise the password alone would be enough to connect another app
    if (apps.some(({ status }) => status === 'verified')) throw redirect('/admin/code', { headers });
    // Half-finished tries would pile up
    for (const { id, status } of apps) {
      if (status === 'unverified') await supabase.auth(`/factors/${id}`, { method: 'DELETE', token });
    }
    const body = { factor_type: 'totp', friendly_name: 'Authenticator app', issuer: 'Pro Posters' };
    const { totp } = newFactorSchema.parse(await supabase.auth('/factors', { token, body }));
    const picture = totp.qr_code.startsWith('data:') ? totp.qr_code : `data:image/svg+xml,${encodeURIComponent(totp.qr_code)}`;
    return data({ picture, secret: totp.secret, problem: null }, { headers });
  }

  const refuse = (problem: string, status: number) => data({ picture: null, secret: null, problem }, { status, headers });
  // Also by login: six digits are few enough to guess from many addresses
  const allowed = (await mayGoOn('signIn', request, supabase, env)) && (await mayGoOn('signIn', request, supabase, env, login));
  if (!allowed) return refuse('That was a lot of tries. Wait 15 minutes, then try again.', 429);
  const code = String(form.get('code') ?? '').replace(/\s/g, '');
  const app = apps.find(({ status }) => status === 'verified') ?? apps[0];
  if (!app || !/^\d{6}$/.test(code)) return refuse('The code has 6 digits.', 400);
  try {
    const { id } = z.object({ id: z.string() }).parse(await supabase.auth(`/factors/${app.id}/challenge`, { token, body: {} }));
    const session = await keepSession(await supabase.auth(`/factors/${app.id}/verify`, { token, body: { challenge_id: id, code } }));
    return redirect('/admin', { headers: session.headers });
  } catch (error) {
    if (error instanceof SupabaseError && (error.status === 400 || error.status === 422)) {
      return refuse('That code is not right. Codes change every 30 seconds, so use the newest one.', 400);
    }
    throw error;
  }
}

export default function SecondStep({ loaderData: { known } }: Route.ComponentProps) {
  // Two of them, so a wrong code does not take the picture away
  const connect = useFetcher<typeof action>();
  const check = useFetcher<typeof action>();
  const busy = connect.state !== 'idle' || check.state !== 'idle';
  const app = connect.data;
  return (
    <main className={styles.page}>
      <p className={styles.brand}><BrandMark /> Pro Posters</p>
      <h1>{known ? 'Enter your code' : 'Protect the portal'}</h1>
      {!known && (
        <p className={styles.lead}>
          The portal holds customers’ names and photos, so it needs a second step. Use any authenticator app, such as
          Google Authenticator.
        </p>
      )}
      {!known && !app?.picture && (
        <connect.Form method="post">
          <button type="submit" name="step" value="connect" className="button" disabled={busy}>Connect my app</button>
        </connect.Form>
      )}
      {app?.picture && (
        <div className={styles.connect}>
          <img src={app.picture} alt="QR code for your authenticator app" width="200" height="200" />
          <p>Scan this with the app. On the same phone, type this key into it instead:</p>
          <p className={styles.secret}>{app.secret}</p>
        </div>
      )}
      {(known || app?.picture) && (
        <check.Form method="post" className={styles.form}>
          <div>
            <label htmlFor="code">6-digit code from your app</label>
            <input id="code" name="code" inputMode="numeric" autoComplete="one-time-code" maxLength={7} required />
          </div>
          <p role="alert" className={styles.problem}>{check.data?.problem}</p>
          <button type="submit" name="step" value="code" className="button" disabled={busy}>{busy ? 'Checking…' : 'Go to the portal'}</button>
        </check.Form>
      )}
      <Form method="post" action="/admin/sign-out">
        <button type="submit" className={styles.leave}>Sign out</button>
      </Form>
    </main>
  );
}
