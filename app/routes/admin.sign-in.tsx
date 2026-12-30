import { data, Form, redirect, useNavigation } from 'react-router';
import { BrandMark } from '~/components/brand-mark';
import styles from '~/components/portal/entrance.module.css';
import { mayGoOn } from '~/orders/limits.server';
import { forgetSession, keepSession, openPortal, readVisitor } from '~/owner/session.server';
import { SupabaseError } from '~/supabase/client.server';
import type { Route } from './+types/admin.sign-in';

export async function loader({ request }: Route.LoaderArgs) {
  const { supabase } = openPortal();
  const { access, headers } = await readVisitor(request, supabase);
  if (access === 'owner') throw redirect('/admin', { headers });
  if (access === 'needsCode') throw redirect('/admin/code', { headers });
  return data(null, { headers });
}

const refuse = (problem: string, status: number, headers: HeadersInit = {}) => data({ problem }, { status, headers });

export async function action({ request }: Route.ActionArgs) {
  const { supabase, env } = openPortal();
  const form = await request.formData();
  const email = String(form.get('email') ?? '').trim().toLowerCase().slice(0, 200);
  const password = String(form.get('password') ?? '').slice(0, 200);
  const allowed =
    (await mayGoOn('signIn', request, supabase, env)) && (await mayGoOn('signIn', request, supabase, env, email));
  if (!allowed) return refuse('That was a lot of tries. Wait 15 minutes, then try again.', 429);
  try {
    const { token, headers } = await keepSession(await supabase.auth('/token?grant_type=password', { body: { email, password } }));
    if ((await supabase.asOwner(token, 'owner_access')) !== 'notInvited') return redirect('/admin/code', { headers });
    await supabase.auth('/logout', { token });
    return refuse('This login is not on the owner list.', 403, await forgetSession());
  } catch (error) {
    if (error instanceof SupabaseError && error.status === 400) return refuse('The email or the password is not right.', 400);
    throw error;
  }
}

export default function SignIn({ actionData }: Route.ComponentProps) {
  const busy = useNavigation().state !== 'idle';
  return (
    <main className={styles.page}>
      <p className={styles.brand}><BrandMark /> Pro Posters</p>
      <h1>Owner sign in</h1>
      <Form method="post" className={styles.form}>
        <div>
          <label htmlFor="email">Email</label>
          <input id="email" name="email" type="email" autoComplete="username" required />
        </div>
        <div>
          <label htmlFor="password">Password</label>
          <input id="password" name="password" type="password" autoComplete="current-password" required />
        </div>
        <p role="alert" className={styles.problem}>{actionData?.problem}</p>
        <button type="submit" className="button" disabled={busy}>{busy ? 'Checking…' : 'Sign in'}</button>
      </Form>
    </main>
  );
}
