# Pro Posters

Online store and owner portal for a small print shop in Tamil Nadu. `MASTER-PROMPT.md` is the full
contract, **except for its look** (sections 5 and 6, and the pictures it lists). The owner replaced
that, last on 30 December 2026. The look now lives in `docs/design/README.md`: clean and white, with
one big picture of a poster wall first.

## Current stage

**Stage 4, full Wall Studio**, on branch `stage-4-studio` (cut from `redesign-minimal`), waiting for the
owner's review. Next is Stage 5, photos. One stage at a time, one branch each. The owner merges.

## Commands

| Command | Does |
| --- | --- |
| `npm run dev` | Dev server with demo data, http://localhost:5173 |
| `npm run dev:phone` | The same, open to phones on this Wi-Fi |
| `npm run build:demo` then `npm run start:demo` | The real build, http://localhost:3000 |
| `npm run typecheck`, `npm run lint`, `npm test` | Types, lint, unit tests |
| `npm run import-designs` | Web copies of new files in `design/` (Mac). Add the line in `designs.ts` first |
| `npm run share-pictures` | Link previews of the ready walls, after one changes |
| `npm run test:browser` | Playwright, against the last `build:demo`. Restart `start:demo` after a build |

## Rules

- **Sizes** are whole hundredths of a millimetre (`Hmm`), **money** is whole paise (`Paise`). Make
  them with `mm()` and `rupees()`. Never store centimetres, pixels or decimals.
- `app/domain/` holds the shop's rules and imports no React, data or settings. ESLint checks this.
- Wall positions are worked out by `layoutWall()`, never stored or typed in by hand. `fillWall()` puts
  one theme on a wall. After adding a wall, run `npm run share-pictures`.
- Pages read data only through `ShopData` (`app/data/`). Nothing falls back from live to demo.
- A star (Vijay) is a collection with a `star` wall picture. To add one: `demoCollections` in
  `app/data/demo/catalogue.ts`, and the slug on each design in `designs.ts`. Never guess who is on a
  poster: go by its text or ask the owner.
- A free wall is a list of prints (`FreePrint`), measured from the top left of its space. All its rules
  are in `app/domain/arrange.ts`. `layoutOf()` and `sizesOf()` answer for ready and free walls alike.
- The studio's address holds the whole wall (`app/lib/wall-link.ts`). Drafts and shared links are that
  address, so old ones must keep opening. It never holds photos or names.
- The bag stores slugs, the gap and where free prints hang, never a price. `prepareOrder()` works out every price again on
  the server and only compares the total the browser sends.
- Search is `searchCatalogue()` in `app/domain/search.ts`. It runs in the browser on the whole list.
- Pages are pre-rendered without the part after "?". Read that only after `useHydrated()`.
- Never build a link to the shop's WhatsApp without its number: `whatsappLink()` throws. Sharing with
  oneself needs none and uses `whatsappShareLink()`.
- `APP_MODE` and `SITE_URL` have no default. A build or start without them stops.
- Vercel-only code stays in `deploy/vercel/` and `vercel.json`.
- Nothing under 16 px, tap targets at least 44 px tall, one main action per screen.
- `design/` holds the owner's original print files. Never change, delete, commit or upload them.
- Say "Polaroid-style". No fake reviews, countdowns or invented scarcity.
- Record choices that are hard to undo in `docs/decisions.md`.

## Known gaps

- The PIN list is nine sample codes. The official list must be imported before Stage 6.
- Demo orders are not saved, and the page says so. Saving is Stage 6.
- Stall address, hours and WhatsApp number are not known yet, and the page says so.
- The Vijay wall in the hero is a picture, not a set people can order. Its sizes and price are not known.
- "Use my photo" in the studio waits for Stage 5. Touch was only tested in an emulated phone.
- Links to pages from later stages open a "Not built yet" page.
- Most designs show film stars, teams, brands or characters. See decision 17 before going live.
