# Pro Posters

Online store and owner portal for a small print shop in Tamil Nadu. `MASTER-PROMPT.md` is the full
contract, **except for its look** (sections 5 and 6, and the pictures it lists). The owner replaced
that, last on 30 December 2026. The look now lives in `docs/design/README.md`: near-black, off-white and
one orange, a turning hall of posters first, and posters shown in real rooms.

## Current stage

**Stage 5, your photos**: Polaroid-style prints, strips, photo posters, design requests and a hidden
calendar, on branch `stage-5-photos` (cut from `fresh-look`), waiting for the owner's review. Next is
Stage 6, orders. One stage at a time, one branch each. The owner merges.

## Commands

| Command | Does |
| --- | --- |
| `npm run dev` | Dev server with demo data, http://localhost:5173 |
| `npm run dev:phone` | The same, open to phones on this Wi-Fi |
| `npm run build:demo` then `npm run start:demo` | The real build, http://localhost:3000 |
| `npm run typecheck`, `npm run lint`, `npm test` | Types, lint, unit tests |
| `npm run import-designs` | Web copies of new files in `design/` (needs Python and Pillow). Add the line in `designs.ts` first |
| `python3 scripts/make-site-pictures.py rooms <folder>` | Room photos, from the originals in that folder. Also `people <folder>` and `strip` (footer) |
| `npm run share-pictures` | Link previews of the ready walls and packs, after one changes |
| `npm run test:browser` | Playwright, against the last `build:demo`. Restart `start:demo` after a build |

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
- Vercel-only code stays in `deploy/vercel/` and `vercel.json`.
- Nothing under 16 px, tap targets at least 44 px tall, one main action per screen.
- `design/` holds the owner's original print files. Never change, delete, commit or upload them.
- Say "Polaroid-style". No fake reviews, countdowns or invented scarcity.
- Record choices that are hard to undo in `docs/decisions.md`.

## Known gaps

- The PIN list is nine sample codes. The official list must be imported before Stage 6.
- Demo orders are not saved, and the page says so. Saving is Stage 6.
- Stall address, hours and WhatsApp number are not known yet, and the page says so.
- Pack savings are starting figures. The paper's weight and finish are not known, so no page names them.
- 21 landscape designs are sold singly and do not hang on walls yet.
- An A6 pack alone is under the ₹199 minimum for delivery. The bag says so.
- Photos never leave the phone yet. Upload with progress and retry, shrinking to 300 dots an inch and the 40 MB
  limit are Stage 6. Print files and the daily deletion are Stage 7.
- The calendar has no price, so its page answers 404. Set `calendar` in `app/data/demo/shop.ts` to see it.
- Touch, the photo picker and Instagram's browser were only tested in an emulated phone.
- Links to pages from later stages open a "Not built yet" page.
- Most designs show film stars, teams, brands or characters. See decision 17 before going live.
