# Setting up the live shop

The demo needs none of this. To see the live shop on your own computer first, without any account, run
`npm run try:live`.

Daily work in the portal is in `docs/owner-guide.md`. Going live is the last part of this page.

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

1. **Make the Supabase project.** Choose the region by hand: "South Asia (Mumbai)", the same place as on the host.
   "Auto" can take one far away, and a move later means a new project. Keep the database password: the next step may ask for it.
2. **Put the tables in.**

   ```bash
   npx supabase login
   ```

   ```bash
   npx supabase link --project-ref YOUR-PROJECT
   ```

   ```bash
   npx supabase db push --remote
   ```

3. **Close the door for strangers.** Supabase, Authentication, Sign In / Providers: turn off "Allow new
   users to sign up".
4. **Make the Turnstile widget.** Mode "Managed". Add the shop's domain, and `localhost` for trying it out. For a test alone,
   [Cloudflare's test keys](https://developers.cloudflare.com/turnstile/troubleshooting/testing/) do without an account. They let
   everybody through, so `npm run check-live` keeps saying TO DO until your own are there.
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

9. **Fill in the settings.** Open `/admin`, then Settings: stall address and hours, what a
   printed sheet costs you, and the shop texts. The WhatsApp number is there already, from step 6. Check it, because every
   order opens a chat with it. An empty text can start from ours. It has gaps for you to fill in and
   is not saved while one is left. Every text is a promise to your customers.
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

## Going live

The order matters. Nothing here is done yet.

1. **Settle the designs.** Most show film stars, teams, brands or characters. Sell only what you may print: decision 17
   in `docs/decisions.md`. A design is taken out of the shop on its page in the portal.
2. **Do steps 1 to 10 above** with the real Supabase project. `npm run check-live` must have no TO DO left.
3. **Have the four help pages read** by somebody who knows the rules for online shops in India: `/shipping`, `/returns`,
   `/privacy` and `/contact`. We wrote them to fit what the shop does. We are no lawyers.
4. **Host it.** Vercel is ready: import the repository, choose the branch `main`, and add every name of the table above
   under Environment Variables, for Production. `SITE_URL` is the final address. Its free plan is
   [not for shops](https://vercel.com/legal/terms), so this needs Pro. To test it alone, the free plan is enough:
   - Settings, Deployment Protection, Vercel Authentication, also for production: then only you can open it. Whether the daily
     job still gets through was not tried.
   - Settings, Functions, Function Regions: Mumbai. A new project starts in Washington, far from the database.
5. **Add your domain** at the host, then the same domain in the Turnstile widget. Change `SITE_URL`, and build again.
6. **Try it like a customer**, with a phone that is not on your Wi-Fi: the list below.
7. **Order once for real**, with a photo, from the bag to the printed sheet. Then cancel it and delete nothing by hand.
8. **Look at the first night.** On the next morning, Storage must say that the daily job ran.

### Being found in search engines

The pages, the map of the site and the facts about every product are made by the build. What is left needs your own accounts. All are free.

1. **[Google Search Console](https://search.google.com/search-console)**: add a property of the kind Domain, and put the TXT record it shows into the
   DNS of the domain. Then Sitemaps, and send `https://<your domain>/sitemap.xml`. Under URL inspection ask for the home page, `/shop`, `/splits` and `/sets`.
2. **[Bing Webmaster Tools](https://www.bing.com/webmasters)**: add the site by hand, sign in to GoDaddy when it asks, and send the same map. Bing also feeds other search engines and assistants.
3. **[Google Business Profile](https://business.google.com)**: only once the stall has an address and hours. This is where real reviews go.
4. **[Google Merchant Center](https://merchants.google.com)**: free product listings, but **not yet**. Google wants people to
   [pay on the website](https://support.google.com/merchants/answer/9158778) without being sent elsewhere, and our orders are paid by UPI after a chat. An account
   now would probably be refused or suspended. It also takes down pictures of brands and stars when their owners complain: decision 17 first.
5. After two weeks look at Search Console, Performance: the words people typed. Words with many views and few clicks need a better title or more posters.

Search Console and Bing were set up on 1 January 2027, with the map of the site. Google knows the owner by a TXT record at GoDaddy that
starts with `google-site-verification`. It must stay there, or Google forgets who the owner is.

Vercel's login in front of the site keeps every search engine out. Check in a private window that the site opens without it.

### On real phones

These could not be tested here. One Android phone and one iPhone are enough, 5 minutes each.

- Open a wall from a link in an **Instagram** story or message, and in WhatsApp. Swap a print and order.
- Pick 10 photos from the gallery. On an iPhone, take some that it made itself (HEIC).
- Drag a photo in its frame, and pinch to zoom. The page itself must stay still.
- Turn off the mobile data while photos are sent, then turn it on again. "Try again" must finish the order.
- Order. WhatsApp must open by itself, in the chat with the shop and with the whole message typed in. Some phones show a page of
  WhatsApp first, with a button to go on. Go back to the browser: the order's page must be there and not open the chat again.
- On an iPhone, open the bag again a day later. The photos should still be there.

### Moving to another host

`deploy/vercel/` and `vercel.json` hold everything that is only for Vercel: the build preset, where the visitor's address
is found, the headers and the time of the daily job. Another host needs its own version of these four things.
