# Decisions

Choices that are hard to change later.

## 1. New look: "Blue tape" (29 December 2026)

- **Choice:** replace the painted-wall look with a home page that is a working wall. See
  `docs/design/README.md`.
- **Reason:** the owner asked for a new, modern and friendlier look. The five other
  shops whose first screen we could see all lead with pictures, not something to try.
- **Rejected:** the painted-wall pictures, black and gold (used by the closest rival), and the
  usual room photo with a headline.

## 2. Tapping a print on the home page selects it there

- **Choice:** the contract says a tap opens Wall Studio. Now the swap happens on the home page, and
  "Build this wall" opens the studio with that layout and print selected.
- **Reason:** the visitor sees a result in one tap, without waiting for a page.

## 3. React Router 7, not 8

- **Choice:** React Router 7.18 in framework mode, with Vite 8 and Vitest 4.
- **Reason:** Vercel's adapter supports only version 7. Version 8 also needs Node 22.22.
- **Rejected:** version 8 without the adapter.

## 4. The wall link holds the layout as readable words

- **Choice:** `/wall/pit-lane?prints=apex.lights-out.slipstream&gap=4&selected=2`
- **Reason:** it survives WhatsApp and Instagram, can be read by a person, and holds nothing
  private. Reel links will use it, so product slugs must never be reused.
- **Rejected:** an encoded blob, and an ID that needs a database.

## 5. Rules the contract left open

- A6 prints inside a wall count towards the minimum of 6.
- A bag with a design request is not blocked by the ₹199 minimum, because its real total is unknown.
- A bag with only a design request shows no delivery charge. It becomes part of the quote.

## 6. `vercel.json` is at the root

- **Choice:** the adapter is in `deploy/vercel/`, but `vercel.json` is at the root.
- **Reason:** Vercel reads its settings only from the project root.

## 7. Orders go to `/api/orders`, not to the bag page

- **Choice:** the bag page sends JSON to its own address, `/api/orders`.
- **Reason:** `/cart` is pre-rendered, so on Vercel it is a static file and cannot take an order.
- **Rejected:** rendering the bag on the server for every visit, which is slower and gains nothing,
  because the bag is on the phone.

## 8. The bag remembers designs, not prices

- **Choice:** `localStorage` key `pp-bag` holds the wall, gap and design slugs of each item.
- **Reason:** a saved price would go out of date without anyone noticing. Slugs must never be reused.

## 9. The bag stays full after the message is made

- **Choice:** making the message does not empty the bag.
- **Reason:** the customer may still change the order, and the shop has not received anything yet.
  Decide in Stage 6, when orders are saved, whether to empty it.

## 10. Search runs in the browser

- **Choice:** the shop page loads every print once and searches it on the phone.
- **Reason:** results are instant, the page can be pre-rendered, and nobody's search reaches a server.
- **Limit:** good for a few hundred prints. Beyond that, move the search to the server. The address
  (`?q=&size=`) can stay the same.

## 11. A wall code opens on Enter, not while typing

- **Choice:** typing PITLANE shows the Pit Lane wall at once. Enter, or a tap on it, opens it.
- **Reason:** codes can be normal words. Someone typing "double" may want something else, and a page
  that changes while they type is a surprise.

## 12. "Try on my wall" uses a ready wall

- **Choice:** the print goes into the first ready wall with a place of that size: Pit Lane for A3 and
  A4, Mini Grid for A6.
- **Reason:** nobody has a wall of their own until drafts exist. Look at this again in Stage 4.

## 13. Every demo catalogue page is pre-rendered

- **Choice:** `react-router.config.ts` lists the demo prints, collections and walls.
- **Must change in Stage 6:** with a real catalogue, new prints have to appear without a new build.

## 14. Two demo designs are not sold in A6

- **Choice:** Lights Out and Summa come in A3 and A4 only.
- **Reason:** it shows that sizes differ per design, and that swapping never offers a wrong size.
