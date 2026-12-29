# Pro Posters

Online store and owner portal for a small print shop in Tamil Nadu. `MASTER-PROMPT.md` is the full
contract, **except for its look** (sections 5 and 6, and the pictures it lists). The owner replaced
that on 29 December 2026. The look now lives in `docs/design/README.md`.

## Current stage

**Stage 1, Foundation**, on branch `stage-1-foundation`, waiting for the owner's review.
Next: Stage 2, first full path. One stage at a time, one branch each. The owner merges.

## Commands

| Command | Does |
| --- | --- |
| `npm run dev` | Dev server with demo data, http://localhost:5173 |
| `npm run dev:phone` | The same, open to phones on this Wi-Fi |
| `npm run build:demo` then `npm run start:demo` | The real build, http://localhost:3000 |
| `npm run typecheck`, `npm run lint`, `npm test` | Types, lint, unit tests |
| `npm run test:browser` | Playwright, against the last `build:demo` |

## Rules

- **Sizes** are whole hundredths of a millimetre (`Hmm`), **money** is whole paise (`Paise`). Make
  them with `mm()` and `rupees()`. Never store centimetres, pixels or decimals.
- `app/domain/` holds the shop's rules and imports no React, data or settings. ESLint checks this.
- Wall positions are worked out by `layoutWall()`, never stored or typed in by hand.
- Pages read data only through `ShopData` (`app/data/`). Nothing falls back from live to demo.
- `APP_MODE` and `SITE_URL` have no default. A build or start without them stops.
- Vercel-only code stays in `deploy/vercel/` and `vercel.json`.
- Nothing under 16 px, tap targets at least 44 px tall, one main action per screen.
- Say "Polaroid-style". No fake reviews, countdowns or invented scarcity.
- Record choices that are hard to undo in `docs/decisions.md`.

## Known gaps

- The PIN list is nine sample codes. The official list must be imported before Stage 6.
- Stall address, hours and WhatsApp number are not known yet, and the page says so.
- Links to pages from later stages open a "Not built yet" page.
