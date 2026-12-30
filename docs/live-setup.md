# Setting up the live shop

The demo needs none of this. To see the live shop on your own computer first, without any account, run
`npm run try:live`.

**Do not send customers here yet.** Photos are not deleted by themselves until Stage 7, and the shop's
policy pages and final host come in Stage 8.

## Accounts, all free and without a card

| Account | For |
| --- | --- |
| [Supabase](https://supabase.com) | Orders, owner login, customer photos |
| [Cloudflare](https://dash.cloudflare.com), Turnstile only | Keeps robots away from the order button |

## Settings

Copy `.env.example` to `.env` and fill it in. Git ignores `.env`. On a host, the same names go in its
environment variables.

| Name | Where it comes from | Secret |
| --- | --- | --- |
| `APP_MODE` | `live` | |
| `SITE_URL` | The address of the shop. On your computer: `http://localhost:3000` | |
| `SUPABASE_URL` | Supabase, Project Settings, Data API | |
| `SUPABASE_PUBLISHABLE_KEY` | Supabase, Project Settings, API Keys. Starts with `sb_publishable_` | |
| `SUPABASE_SECRET_KEY` | The same page. Starts with `sb_secret_` | Yes: it opens every order and photo |
| `TURNSTILE_SITE_KEY` | Cloudflare, Turnstile, your widget | |
| `TURNSTILE_SECRET_KEY` | The same page | Yes |
| `CRON_SECRET` | Make one with `openssl rand -hex 32`. The daily job of Stage 7 uses it | Yes |

A build or start with one of these missing stops and names it. The old Supabase keys that start with `eyJ`
do not work here.

## Steps

1. **Make the Supabase project.** Take a region near your customers, such as Mumbai. Keep the database
   password: the next step asks for it.
2. **Put the tables in.**

   ```bash
   npx supabase login
   ```

   ```bash
   npx supabase link --project-ref YOUR-PROJECT
   ```

   ```bash
   npx supabase db push
   ```

3. **Close the door for strangers.** Supabase, Authentication, Sign In / Providers: turn off "Allow new
   users to sign up".
4. **Make the Turnstile widget.** Mode "Managed". Add the shop's domain, and `localhost` for trying it out.
5. **Fill `.env`**, as above.
6. **Add the designs, walls and prices.** Safe to run again after new designs.

   ```bash
   npm run fill-database
   ```

7. **Add the PIN codes.** Download "All India Pincode Directory" as CSV from
   [data.gov.in](https://www.data.gov.in/resource/all-india-pincode-directory-till-last-month), then:

   ```bash
   npm run import-pins -- path/to/list.csv
   ```

8. **Make the first owner.** It asks for an email and a new password. The first sign-in at `/admin` then asks
   you to connect an authenticator app.

   ```bash
   npm run add-owner
   ```

9. **Set the WhatsApp number.** Supabase, Table Editor, `settings`, column `whatsapp_number`: country code and
   digits only, such as `919876543210`. The stall's address and hours are in the same row. The portal gets a
   page for this in Stage 7.
10. **Check everything.** It says what is still missing, and tries to read orders as a stranger.

    ```bash
    npm run check-live
    ```

11. **Run it.**

    ```bash
    npm run build:live
    ```

    ```bash
    npm run start:live
    ```

## Good to know

- **Lost authenticator app:** delete the user in Supabase, Authentication, Users, and run `npm run add-owner`
  again. Orders do not depend on the login.
- **An owner leaves:** delete their row in the table `owners`. It works at once.
- **Prices** are in `settings`, column `rules`, in paise. Pages show a new price after the next build. Orders
  use it at once and ask the customer to accept it.
- **A quiet week:** Supabase pauses a free project after a week without use. Open its dashboard to wake it up.
  The daily job of Stage 7 prevents this.
- **Never** put a `sb_secret_` key anywhere but in `.env` or the host's settings. If one gets out, make a new
  one on the API Keys page and delete the old one.
