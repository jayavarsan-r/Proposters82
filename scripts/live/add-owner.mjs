/** Makes a login for an owner and puts it on the list: `npm run add-owner` asks for the email and a password. */
import { createInterface } from 'node:readline';
import { Writable } from 'node:stream';
import { ask, call } from './supabase.mjs';

let hidden = false;
const screen = new Writable({
  write(text, _, done) {
    if (!hidden) process.stdout.write(text);
    done();
  },
});
const keyboard = createInterface({ input: process.stdin, output: screen, terminal: process.stdin.isTTY });
const lines = keyboard[Symbol.asyncIterator]();
const readAnswer = async (text) => {
  process.stdout.write(text);
  return (await lines.next()).value ?? '';
};
const email = (await readAnswer('Email: ')).trim().toLowerCase();
hidden = true;
const password = await readAnswer('Password, at least 12 characters (it does not show): ');
keyboard.close();
process.stdout.write('\n');
if (!email.includes('@') || password.length < 12) {
  console.error('That needs a real email and at least 12 characters. Nothing was made.');
  process.exit(1);
}

const { ok, status, body } = await ask('/auth/v1/admin/users', { body: { email, password, email_confirm: true } });
if (!ok && body?.error_code !== 'email_exists') {
  console.error(`Supabase did not make the login: ${status} ${body?.msg ?? body?.message ?? ''}`);
  process.exit(1);
}
if (!ok) console.log('This login exists already, and keeps its old password.');
if (!(await call('add_owner', { p_email: email }))) {
  console.error('The login was not found, so nobody was added.');
  process.exit(1);
}
console.log('This person is an owner now. The first sign-in at /admin asks them to connect an authenticator app.');
