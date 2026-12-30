import { redirect } from 'react-router';
import { forgetSession, openPortal, readVisitor } from '~/owner/session.server';
import type { Route } from './+types/admin.sign-out';

export async function action({ request }: Route.ActionArgs) {
  const { supabase } = openPortal();
  const { access, token } = await readVisitor(request, supabase);
  // Supabase forgets the session too, so a copied cookie is worth nothing
  if (access !== 'signedOut') await supabase.auth('/logout?scope=local', { token }).catch(() => null);
  return redirect('/admin/sign-in', { headers: await forgetSession() });
}

export const loader = () => redirect('/admin');
