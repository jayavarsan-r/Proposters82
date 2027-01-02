# Pro Posters

Online store and owner portal for a small print shop in Tamil Nadu. `MASTER-PROMPT.md` is the full
contract, **except for its look** (sections 5 and 6, and the pictures it lists). The owner replaced
that, last on 30 December 2026. The look now lives in `docs/design/README.md`: near-black, off-white and
one orange, wall collections in a real room first, then a turning hall of posters, and posters shown in real rooms.
The owner also replaced two points of section 10 that day: an order opens WhatsApp by itself, and the bag asks for the address
(decisions 48 and 49).

## Current stage

All eight stages and the split posters (decision 54) are in `main`. The shop runs on Vercel for the owner's own test, behind Vercel's login: free while only the
owner tests, then Pro (decision 53). It is not open to customers yet. The real Supabase project has the sixteen migrations up to `20270102100000_old_address.sql` and the catalogue since
30 December 2026, so those files are in use. `docs/live-setup.md` ends with the steps to go live.
The owner merges.

## Commands

| Command | Does |
| --- | --- |
| `npm run dev` | Dev server with demo data, http://localhost:5173 |
| `npm run dev:phone` | The same, open to phones on this Wi-Fi |
| `npm run build:demo` then `npm run start:demo` | The real build, http://localhost:3000 |
| `npm run try:live` | The live shop and portal on this computer, without accounts, with seven made-up orders, http://localhost:3100. `-- --phone` opens it to phones, `-- --dev` runs from the source |
| `npm run dev:live`, `build:live`, `start:live` | The live shop with the keys in `.env` |
| `npm run fill-database`, `import-pins`, `add-owner`, `check-live`, `restore-backup` | Set the live shop up. Steps in `docs/live-setup.md` |
| `npm run upload-catalogue` | Counts the owner's catalogue in `../Poster-Catalogue` and uploads nothing. `-- --upload` with codes, or `all`, makes drafts. `-- --pictures` adds a picture that is new in its list `PICTURES` to the drafts (needs Python and Pillow). `-- --print-files`, with codes or for all, sends the names and fingerprints of the sets' print files, never a file |
| `npm run print-files` | Full-size files for the planner, from `design/` into `print-files/` (ignored by Git). Slugs after `--` make only those |
| `npm run typecheck`, `npm run lint`, `npm test` | Types, lint, unit and database tests |
| `npm run import-designs` | Web copies of new files in `design/` (needs Python and Pillow). Add the line in `designs.ts` first |
| `python3 scripts/make-site-pictures.py rooms <folder>` | Room photos, from the originals in that folder. Also `people <folder>` and `strip` (footer) |
| `npm run share-pictures` | Link previews of the ready walls and packs, after one changes |
| `npm run test:browser` | Playwright, against the last `build:demo`. Restart `start:demo` after a build |
| `npm run test:live` | Builds the live shop against the stand-in and tests it in a browser, about a minute |

## Rules

- **Sizes** are whole hundredths of a millimetre (`Hmm`), **money** is whole paise (`Paise`). Make
  them with `mm()` and `rupees()`. Never store centimetres, pixels or decimals.
- `app/domain/` holds the shop's rules and imports no React, data or settings. ESLint checks this.
- Wall positions are worked out by `layoutWall()`, never stored or typed in by hand. `fillWall()` puts
  one theme on a wall. After adding a wall, run `npm run share-pictures`.
- Pages read data only through `ShopData` (`app/data/`). Nothing falls back from live to demo.
- A design's first collection is its main one, and the narrower one goes first (`'avengers superheroes'`).
  New ones go in `demoCollections` in `app/data/demo/catalogue.ts` and on each design in `designs.ts`.
  Never guess who is on a poster: go by its text or ask the owner.
- `sizesToSell()` decides the sizes of a design: its own, all smaller ones, and a bigger one only from
  140 dpi. `enlarged` is said on the page, in the bag and in the order message.
- A free wall is a list of prints (`FreePrint`), measured from the top left of its space. Its rules are in
  `app/domain/arrange.ts`, and `tidyWalls()` in `tidy.ts` lines prints up by itself after every change,
  until one is placed by hand. `layoutOf()` and `sizesOf()` answer for ready and free walls alike.
- A combo pack is a ready wall with `pack: true` (`app/data/demo/shop.ts`, helpers in `app/lib/packs.ts`).
- A split poster is a pack whose prints are all sheets of one picture (`isSplit()`). Its line is in `app/data/demo/splits.json`, its file in
  `design/`, and it is shown on `/splits`, not with the combo packs. Only pictures made for several sheets: never cut up a single poster.
- A split poster or wall collection from the owner's catalogue is a set: `ShopSet` in `app/domain/sets.ts`, `app/data/bundles.ts`, table `bundles`. It is no wall:
  it has several photos of the whole and may use sheets on their side. It is sold whole at its own price, on `/sets/…`, and listed on `/sets` or `/splits`.
  Lists, search and the bag take `toCard()`, which is smaller. `SetListing` is its page in the shop and in the portal. The demo has four made-up ones.
- The home page opens with wall collections (`WallSpotlight`, decision 62). `SPOTLIGHT` and `MORE_WALLS` in `app/routes/home.tsx` name them, and only walls that
  bring free delivery alone belong in the first. What a set brings free stands right under its price (`SetGifts`).
- Offers are `rules.offers` (decision 57). `quoteBag()` works them out, and their words are in `app/components/offers.tsx`. A crossed-out price
  comes only from `pricedSingly()`: what single posters cost today. Never type one in.
- The server picks the gifts of an order (`app/domain/gifts.ts`) when it saves it. They are order lines at ₹0, and only the portal says which.
- A page for a person, team, car or style opens by itself when four posters name it (`app/data/topics.ts`, decision 59). Its words must mean
  nothing else in this shop. Link to one only through `openTopics()`, or the link may lead nowhere.
- Titles, descriptions and facts for search engines come from `pageMeta()`, `app/lib/page-words.ts` and `app/lib/structured-data.ts`. They say only what
  the page says. Never add a rating, a review or a delivery area. A new page goes in `app/data/public-pages.ts`, for the build and the sitemap.
- In the shop a picture from the store has the address `/pictures/<id>/<width>/<name>.webp` (`app/domain/picture-address.ts`). Never change its shape: search
  engines know it. The portal keeps the store's own addresses.
- Guides are `app/data/guides.ts` and, by the same slug, `app/guides/texts.tsx`. Every price and size in them is worked out, never typed. `evenWall()`
  draws their walls and those of the size tool.
- The first picture of a page loads at once (`eager` on cards, fans and rooms), and all below it are lazy. A lazy first picture cost up to 4 seconds on a slow phone.
- The menu has one place for packs, split posters and wall collections (`setsLinks()` in `app/data/menu.ts`), and `SetTabs` joins their pages.
- A page's data holds only the posters it shows (decision 58). Long lists draw 60 and a button for more (`useFurther()` and `Further`). The bag gets `lighter()` posters.
- The owner renames posters and sets in the portal, one at a time. The address of a page stays, because bags, orders and search engines know it.
- A set is published only with a price. Never delete one that was ordered: the order finds its picture and print files by its code. Archive it.
- `npm run upload-catalogue -- --print-files` tells the planner the file of every sheet (`bundle_files`). A sheet without one stays in the print plan and is said.
- `scripts/live/upload-catalogue.py` sends web copies of the pictures named in it, never a print master, and makes drafts only.
  The catalogue and its list are never changed. Its log is in `../Poster-Upload`. `COLLECTIONS` in it maps the catalogue's themes to the shop's.
- Rooms are photos with a measured wall (`app/lib/rooms.ts`), so prints on them are to scale. Sources and
  licence are in `assets/rooms/README.md`. No phone beside A3, A4 or A6 posters.
- `placePhoto()` in `app/domain/crop.ts` is the only crop rule. Never crop with CSS or by hand.
- Customer photos live in IndexedDB (`app/lib/photo-box.ts`). Local storage, links, messages and logs get
  their random id at most. `app/lib/unfinished.ts` keeps the work in the editors, `photo-items.ts` its shapes.
- An own photo on a wall is a design with the slug `photo-…` (`app/lib/own-photos.ts`). Look designs up with
  `findDesign()`, so that these are found too.
- `SAMPLE_PHOTOS` (`app/lib/photos.ts`) are examples on the pages, never a customer's. The menu's collections come
  from the root loader, which is on every page, so keep it small.
- The studio's address holds the whole wall (`app/lib/wall-link.ts`). Drafts and shared links are that
  address, so old ones must keep opening. It never holds photos or names.
- The bag stores slugs, the gap and where free prints hang, never a price. `prepareOrder()` works out every price again on
  the server and only compares the total the browser sends.
- Search is `searchCatalogue()` in `app/domain/search.ts`. It runs in the browser on the whole list.
- Pages are pre-rendered without the part after "?". Read that only after `useHydrated()`.
- An order opens the chat with the shop by itself, once (`order-sent.tsx`). The customer only presses Send. The number is `SHOP_WHATSAPP`
  in `app/data/demo/shop.ts`, and in the live shop the one in Settings. Specs import `test` from `tests/test.ts`, which keeps every test
  away from the real WhatsApp.
- Never build a link to the shop's WhatsApp without its number: `whatsappLink()` throws. Sharing with
  oneself needs none and uses `whatsappShareLink()`.
- `APP_MODE` and `SITE_URL` have no default. A build or start without them stops. On Vercel both are in the
  project's Environment Variables.
- The database is reached only through the SQL functions in `supabase/migrations`, called from
  `app/supabase/client.server.ts`. A new table needs row-level security, a `revoke all` and its own grants, and a
  test in `tests/database/`. Never edit a migration that is in use, which all up to `20270102100000_old_address.sql` are: add one.
- Every `update` and `delete` in SQL names its rows with `where`, also on a table of one row. Supabase's API refuses it otherwise, and PGlite does not. A test looks for it.
- `tests/stand-in/` plays Supabase: the real migrations in PGlite, and its login and storage addresses.
- A delivery needs street, town and PIN code. The address is saved with the order and shown in the portal, never in the message or its link,
  and `tidy_up` deletes it at the same times as the photos.
- One attempt makes one order (`app/lib/checkout.ts`). The server looks at every photo before it saves.
- Only `owner_access()` in the database decides who is an owner. Every portal page starts with `requireOwner()`, and every
  SQL function for owners with `require_owner()`. Such a function answers null when it is done, or one word saying why not.
- Portal pages answer with `data(…, { headers: owner.headers })`, or the renewed login is lost. Forms use `Act`, and `answer()`
  and `refuse()` from `app/owner/portal.server.ts`.
- An order's next steps are `nextStages()` in `app/domain/order-stage.ts` and `move_order` in SQL. A test compares the two.
- Print sheets come from `planSheets()` in `app/domain/sheets.ts`, and PDFs from `app/lib/sheet-pdf.ts`. Print files are matched by
  SHA-256 and never uploaded.
- A design's price is `posterPrice()`: its own, or else the usual one. Publishing a wall adds a version. Never change an old one.
- The daily job is `runDailyJob()`. Every step must be safe to repeat, and a failure goes into `job_runs`.
- Never log a request's content: no names, PIN codes, notes, photo paths or keys.
- Vercel-only code stays in `deploy/vercel/` and `vercel.json` (headers and the time of the daily job).
- Nothing under 16 px, tap targets at least 44 px tall, one main action per screen.
- The help pages take prices and days from the settings. What the owner promises is their own text (`app/domain/policies.ts`). The
  privacy page describes what the code does, so change it together with the code.
- Count only what is in `COUNTED` (`app/lib/count.ts`), by day and wall, and never anything about who it was.
- Every page has a Content Security Policy (`app/config/content-policy.ts`). A new address that a page loads from or sends to must
  be added there. In the portal every inline script needs the nonce.
- Never put a name into an address: hosts log addresses. The order search goes by POST.
- Posters are WebP, made by `npm run import-designs`. Their JPEG is for link previews only (`shareImage`).
- `design/` holds the owner's original print files. Never change, delete, commit or upload them.
- Say "Polaroid-style". No fake reviews, countdowns or invented scarcity.
- Record choices that are hard to undo in `docs/decisions.md`.

## Known gaps

- The demo's PIN list is nine sample codes. The live shop needs the official list (`npm run import-pins`).
- Demo orders are not saved, and the page says so.
- On real Supabase only the tables, their rights and the catalogue were tried (`npm run check-live`). The owner's login works. Orders and photos
  were not tried yet. Turnstile runs on Cloudflare's test keys.
- The daily job runs only on a host. It, Vercel's cron and the deploy hook were never tried for real.
- A change in the portal shows in the shop after "Update the shop" (`REBUILD_URL`), or the night after.
- Printing in true size and colour was checked in the PDF, not on paper.
- The check of the cut only warns. It cannot read, and misses soft edges.
- Pictures that were replaced in the portal stay in the store. The shop needs them until the next build.
- The owner has not written the texts for delivery, privacy, seller and complaints yet, and no lawyer has read ours. In the live shop a page says so when its text is missing.
- The stall address, its hours and the returns text are the owner's, of 1 January 2027, and are typed in under Settings. That prints of own photos cannot be
  returned is in the code: on `/returns` and in the bag.
- Demo orders open a real chat with the shop, but the message names walls and sizes, not each poster. That is in the portal, for live orders.
- Pack savings are starting figures. The paper and its finish are in `app/lib/shop-words.ts`.
- The five split posters of 31 December 2026 have 45 to 64 dpi on their A4 sheets: fine on a screen, too soft to sell as prints. Two show real
  teams' logos.
- 21 landscape designs are sold singly and do not hang on walls yet.
- An A6 pack alone is under the ₹199 minimum for delivery. The bag says so.
- The calendar has no price, so its page answers 404. Set it in Settings, or in `app/data/demo/shop.ts` for the demo.
- All 262 sets (159 split posters, 103 wall collections) are priced and published in the real project since 2 January 2027. 58 of the collections (`COL-…-101` to
  `-158`) were put together from single posters here, not in the catalogue: their list, pictures and scripts are in `../New-Collections`, and `upload-catalogue` does not know them.
- The planner knows the print files of all sets but two sheets: `black-tie` and `city-in-the-glasses`. The folder with the originals of the 16 designs `a6v-…` and of the
  pack The Big Picture (`a4v-…`) is gone from `../custoe_print`, so `print-files` cannot make those again.
- All 786 single posters of the catalogue are in the real project, and 743 of them are published. 43 are still drafts: 42 have a border too near the cut,
  and IND-A4-402 looks like `a6-074`. Of the published ones 227 have text or detail within 4 mm of the cut. Both lists are in `../Poster-Upload/cut-check.csv`.
- The planner knows no print file of the 331 older designs, so gifts come from the catalogue's posters. They are loaded under Files in the portal.
- The bag page is made in the build, so a set that was published since is "no longer sold" in the bag until "Update the shop". The same goes for posters.
- The guide pictures of the sets still show the small print for the print shop (`Print-Files`, `Components.csv`).
- 54 of the 159 split posters of the catalogue cost less than the ₹199 minimum for delivery. Their pages say so.
- Touch, the photo picker, Safari and Instagram's browser were never tried on a real phone. The list for that is in `docs/live-setup.md`.
- CPU time was measured on a Mac, not on a host: 20 to 45 ms for a portal page, about 23 ms to save an order.
- Search Console and Bing know the site since 1 January 2027, and nothing was measured there yet. Merchant Center needs payment on the website
  (`docs/live-setup.md`). The Google Business Profile exists since that day. Nobody sees it until
  Google has verified it with the owner.
- On a slow phone the main picture of `/splits` and `/wall` takes about 2.9 seconds, a little over Google's 2.5. It is the large photo of the room.
- `/shop` and the collections carry the whole list for the search, about 180 KB packed.
- Most designs show film stars, teams, brands or characters. See decision 17 before going live.
