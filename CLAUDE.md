# Pro Posters

Online store and owner portal for a small print shop in Tamil Nadu. `MASTER-PROMPT.md` is the full
contract, **except for its look** (sections 5 and 6, and the pictures it lists). The owner replaced
that, last on 30 December 2026. The look now lives in `docs/design/README.md`: near-black, off-white and
one orange, a turning hall of posters first, and posters shown in real rooms.

## Current stage

**Stage 7, the owner portal**: orders, designs, walls, settings, print sheets, money report and the daily job, on branch
`stage-7-owner-portal` (cut from `stage-6-real-orders`), waiting for the owner's review. It has only run against the
stand-in, never against a real Supabase project. Next is Stage 8, the launch. One stage at a time, one branch each.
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
- Never build a link to the shop's WhatsApp without its number: `whatsappLink()` throws. Sharing with
  oneself needs none and uses `whatsappShareLink()`.
- `APP_MODE` and `SITE_URL` have no default. A build or start without them stops. On Vercel both are in the
  project's Environment Variables.
- The database is reached only through the SQL functions in `supabase/migrations`, called from
  `app/supabase/client.server.ts`. A new table needs row-level security, a `revoke all` and its own grants, and a
  test in `tests/database/`. Never edit a migration that is in use: add one.
- `tests/stand-in/` plays Supabase: the real migrations in PGlite, and its login and storage addresses.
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
- `design/` holds the owner's original print files. Never change, delete, commit or upload them.
- Say "Polaroid-style". No fake reviews, countdowns or invented scarcity.
- Record choices that are hard to undo in `docs/decisions.md`.

## Known gaps

- The demo's PIN list is nine sample codes. The live shop needs the official list (`npm run import-pins`).
- Demo orders are not saved, and the page says so.
- Real Supabase and Turnstile were never tried. `npm run check-live` is for that.
- The daily job runs only on a host. Real Supabase, its storage, Vercel's cron and the deploy hook were never tried.
- A change in the portal shows in the shop after "Update the shop" (`REBUILD_URL`), or the night after.
- Printing in true size and colour was checked in the PDF, not on paper.
- The check of the cut only warns. It cannot read, and misses soft edges.
- Pictures that were replaced in the portal stay in the store. The shop needs them until the next build.
- The policy texts are only stored. Their pages come in Stage 8, with the counted events.
- Stall address, hours and WhatsApp number are not known yet, and the page says so. They are typed in under Settings.
- Pack savings are starting figures. The paper's weight and finish are not known, so no page names them.
- 21 landscape designs are sold singly and do not hang on walls yet.
- An A6 pack alone is under the ₹199 minimum for delivery. The bag says so.
- The calendar has no price, so its page answers 404. Set it in Settings, or in `app/data/demo/shop.ts` for the demo.
- Touch, the photo picker and Instagram's browser were only tested in an emulated phone.
- Links to pages from later stages open a "Not built yet" page.
- Most designs show film stars, teams, brands or characters. See decision 17 before going live.
