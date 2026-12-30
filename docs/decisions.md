# Decisions

Choices that are hard to change later.

## 1. New look: "Blue tape" (29 December 2026, replaced by 15)

- **Choice:** replace the painted-wall look with a home page that is a working wall. See
  `docs/design/README.md`.
- **Reason:** the owner asked for a new, modern and friendlier look. The five other
  shops whose first screen we could see all lead with pictures, not something to try.
- **Rejected:** the painted-wall pictures, black and gold (used by the closest rival), and the
  usual room photo with a headline.

## 2. Tapping a print on the home page selects it there (replaced by 15)

- **Choice:** the contract says a tap opens Wall Studio. Now the swap happens on the home page, and
  "Build this wall" opens the studio with that layout and print selected.
- **Reason:** the visitor sees a result in one tap, without waiting for a page.

## 3. React Router 7, not 8

- **Choice:** React Router 7.18 in framework mode, with Vite 8 and Vitest 4.
- **Reason:** Vercel's adapter supports only version 7. Version 8 also needs Node 22.22.
- **Rejected:** version 8 without the adapter.

## 4. The wall link holds the layout as readable words

- **Choice:** `/wall/pit-lane?prints=kratos.porsche-racing.cr7&gap=4&selected=2`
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

## 14. Two demo designs are not sold in A6 (replaced by 16)

- **Choice:** Lights Out and Summa come in A3 and A4 only.
- **Reason:** it shows that sizes differ per design, and that swapping never offers a wrong size.

## 15. New look: white wall (30 December 2026)

- **Choice:** a plain white shop with black type. The home page shows posters, themes and prices, and
  links to the wall editor instead of starting with it.
- **Reason:** the owner found Blue tape childish and asked for a clean, minimal, modern shop.

## 16. The shop sells the owner's designs, each in the size it was supplied in

- **Choice:** `app/data/demo/designs.ts` lists 151 posters from `design/` (A3, A4 and A6). Web copies
  are in `assets/posters`. The originals stay out of git, because they are about 250 MB.
- **Reason:** an A6 file is too small to print as A3. Selling an A3 design in smaller sizes as well is
  possible, and is the owner's choice.
- **Paper shape:** the A3 files are 2:3, slightly taller than A3 paper. The shop shows them cut to A3,
  as they would print.
- **Left out:** A3 10, 20, 21 and 22, A4 page 23 and A6 17 (political, the owner decides), A6 53, 59
  and 60 (sideways), A6 72 and 101 (the same as 71 and 70).

## 17. The designs need permission before the shop goes live

- **Open:** contract section 6 rules out film stars, film titles, team names, brand logos and
  characters. Most of the owner's designs show them. They are in the demo because the owner asked.
  Decide before any public launch.

## 18. A star is a collection, and a poster can be in several collections

- **Choice:** `Product.collections` is a list, the main one first. A star's collection also has a wall
  picture. Vijay is the first, and his posters stay in Cinema as well.
- **Reason:** people look for a star before a theme. The next star needs no new page.
- **Who is on a poster:** a design joined Vijay when its own text says so (name, film, party) or when
  the same photo is in the wall picture the owner sent as "vijay design". The rest wait for the owner.
- **The hero wall:** cut from that picture, 1982 px wide. It is sharp enough to show, not to print or
  to sell its posters one by one. That needs the original files.

## 19. Three bigger walls and one-tap themes

- **Choice:** Star Wall (13 posters), House Full (18) and Big Grid (20) join the three walls of the
  contract. A row can now hold a stack of prints. "Fill the wall with" hangs one theme on every place.
- **Reason:** the owner likes how posterized.in sells whole walls. Taken from it: choosing a layout by
  picture and price, and filling it in one tap. Not taken: its art, names, badges and old prices.
- **Prices:** the normal price of every print added up. A set saving is the owner's to decide
  (`setSaving`).
- **Themes:** one is offered only when it has enough designs in the right sizes, each used once.

## 20. A free wall is its own list of prints

- **Choice:** "Arrange freely" copies a ready wall into prints with their own place. Ready walls keep
  working out their places. Drafts, shared links and the bag all use the same form.
- **Links:** `free=a4_1000_2000_kratos` is size, distance from the left and top in hundredths of a
  millimetre, and design. People keep these links, so this form must stay readable.
- **Limits:** 24 prints on a wall, so the hanging guide stays on one page, and 20 saved walls.
- **Price:** the prints added up. The set saving stays while the sizes are those of the ready wall.

## 21. The hanging guide is written without a PDF package

- **Choice:** `app/lib/guide-pdf.ts` writes the one page itself, in the browser, only when asked.
- **Reason:** it needs rectangles and text, and a PDF library is far bigger than the studio itself.
- **Cost:** the built-in PDF fonts have no Tamil letters. A Tamil title is left out of the list, and the
  number and size stay.

## 22. "Send to my WhatsApp" opens WhatsApp without a number

- **Choice:** a `wa.me/?text=` link. The customer picks the chat, their own or a friend's.
- **Reason:** the shop's number is not known, and this message is not for the shop.
