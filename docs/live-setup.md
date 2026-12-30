# Setting up the live shop

The demo needs none of this. To see the live shop on your own computer first, without any account, run
`npm run try:live`.

**Do not send customers here yet.** The shop's policy pages and final host come in Stage 8.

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
| `CRON_SECRET` | Make one with `openssl rand -hex 32`, at least 16 characters. The daily job needs it | Yes |
| `REBUILD_URL` | Optional. Vercel, Settings, Git, Deploy Hooks: make one for the branch `main`. The button "Update the shop" calls it | Yes: whoever has it can start builds |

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

9. **Fill in the settings.** Open `/admin`, then Settings: WhatsApp number, stall address and hours, what a
   printed sheet costs you, and the policy texts.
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

## Print files

The full-size files never leave your computer. The portal only has to know which file belongs to which design.

1. Make print files of the designs in `design/`, or of some of them. All of them take a few minutes and about
   1 GB. They land in `print-files/`, which Git ignores.

   ```bash
   npm run print-files
   ```

2. In the portal, open Print files and choose that folder. It reads the files on your computer and keeps
   their names, sizes and fingerprints.
3. When you print, the planner asks for the same folder.

Designs that you add in the portal bring their print file with them. Put it into the same folder.

## Daily job and backups

- **Daily job:** `vercel.json` has it at 20:30 UTC, which is 02:00 in India. The free plan may start it up to an
  hour later. It deletes photos after the times in Settings, and once a week it makes a backup. The portal shows
  its last run under Storage. To start it by hand, with the secret from `.env`:

  ```bash
  node --env-file=.env -e "fetch(process.env.SITE_URL + '/api/daily', { headers: { Authorization: 'Bearer ' + process.env.CRON_SECRET } }).then(async (r) => console.log(r.status, await r.text()))"
  ```

- **Backup:** the portal, under Storage, has "Download backup" and the last four weekly copies. A backup has
  customers' names and PIN codes in it, so keep it private. Photos and logins are not in it.
- **Restore:** only into a new project without orders. Do steps 1 to 5 above, then:

  ```bash
  npm run restore-backup -- path/to/pro-posters-2027-01-04.json
  ```

  Then go on with step 7. If you added designs in the portal, copy the store `design-pictures` as well: a backup
  has only the names of those pictures.

## Good to know

- **Lost authenticator app:** delete the user in Supabase, Authentication, Users, and run `npm run add-owner`
  again. Orders do not depend on the login.
- **An owner leaves:** delete their row in the table `owners`. It works at once.
- **Prices** are in the portal, under Settings. Pages show a new price after "Update the shop". Orders use it
  at once and ask the customer to accept it.
- **A quiet week:** Supabase pauses a free project after a week without use. Open its dashboard to wake it up.
  The daily job prevents this once the shop is on its host.
- **Never** put a `sb_secret_` key anywhere but in `.env` or the host's settings. If one gets out, make a new
  one on the API Keys page and delete the old one.
