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

## 12. "Try it on a wall" uses a ready wall (the choice of wall is now the smallest that has the size)

- **Choice:** the print goes into the first ready wall with a place of that size: Pit Lane for A3 and
  A4, Mini Grid for A6.
- **Reason:** nobody has a wall of their own until drafts exist. Look at this again in Stage 4.

## 13. Every demo catalogue page is pre-rendered

- **Choice:** `react-router.config.ts` lists the demo prints, collections and walls.
- **Must change in Stage 6:** with a real catalogue, new prints have to appear without a new build.

## 14. Two demo designs are not sold in A6 (replaced by 16)

- **Choice:** Lights Out and Summa come in A3 and A4 only.
- **Reason:** it shows that sizes differ per design, and that swapping never offers a wrong size.

## 15. New look: white wall (30 December 2026, replaced by 23)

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

## 20. A free wall is its own list of prints ("Arrange freely" is gone, see 24)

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

## 23. New look: dark hall, white shop (30 December 2026)

- **Choice:** near-black, off-white and one orange, a turning hall of posters as the hero, and real rooms.
  See `docs/design/README.md`.
- **Reason:** the owner found the white look plain and sent four lively sites as examples. He also asked
  for another palette, and for a hero that does not belong to Vijay alone.
- **Room photos:** four free ones from Unsplash, which allows use in a shop. The owner agreed to stock
  photos. A photo that the owner takes of his own prints would be better, and can replace any of them in
  `app/lib/rooms.ts` once its wall is measured.

## 24. Walls arrange themselves

- **Choice:** `tidyWalls()` puts any set of prints into even rows. It runs after every add, remove and
  resize. Placing a print by hand turns it off for that wall, and "Tidy up" turns it on again.
- **Links:** `tidy=1` marks a wall that arranges itself, and `_fixed` a space the customer measured.
  Older links have neither and open as they were saved.
- **Space:** a space nobody measured grows with the posters. A measured one never does: the studio says
  that there is no room.

## 25. A design sells in more sizes than it was supplied in

- **Choice:** every design sells in its own size and all smaller ones, and in a bigger one when the file
  has at least 140 dots per inch there (`sizesToSell()`). Today that is A6 to A4, for 175 designs. None
  is sharp enough to grow to A3.
- **Reason:** the owner wants an A6 design to be orderable as A4. 140 dpi is soft up close and fine at
  arm's length.
- **Safety:** the poster page, the bag and the WhatsApp message all say when a print is enlarged, so the
  shop can check the file before it prints.
- **Not enlarged:** the 16 Vijay pictures that came through WhatsApp. They are sold in A6 only.

## 26. Combo packs are ready walls with `pack: true`

- **Choice:** twelve packs use the same form, prices and studio as walls. A pack can be ordered in one
  size for all.
- **Saving:** `setSaving` survives a design swap and extra posters. It ends when a size changes or a
  poster is taken off.
- **Open:** the savings are a starting point. The owner confirms them in `app/data/demo/shop.ts`.

## 27. The second batch of designs

- **Choice:** the shop lists 297 designs. About 80 of the new files were repeats of one that was already
  there. Each is sold once, and every file in `design/` is untouched.
- **Collections:** Avengers, Spider-Man, Dhoni & Kohli and others joined. A design's first collection is
  its main one, and the narrower one goes first.
- **Left out:** `a3c-14` (its text names the leader of an organisation that is banned in India), `a4b-1`
  (carries another photographer's © mark) and `a6b-015` (a party leader with a party symbol). The owner
  decides.
- **Wide designs:** 21 are landscape. They are sold one by one and do not hang on walls yet.

## 28. The menu and the photos section

- **Choice:** the root loader sends every page the name, count and first poster of each collection, so the
  menu opens at once. It never reloads while someone browses.
- **Photos:** eight free ones from Unsplash stand in for the customer's own (`assets/photos/README.md`).
  Film stars there suggested that the shop prints pictures it does not own.
- "Print your photos" led to the "Not built yet" page until Stage 5 (see 29).

## 29. Customer photos live in the browser's own database until the order

- **Choice:** IndexedDB `pp-photos` holds a redrawn copy of each photo: upright, at most 4961 px on the
  long side, as JPEG. Drawing it again removes the place, the date and the phone model. Unfinished work and
  the bag, in local storage, name photos by a random id only.
- **Rejected:** local storage (the contract forbids it, and it holds about 5 MB), and sending photos to the
  server early (they would leave the phone before the customer agrees).
- **Where nothing can be kept** (some in-app and private windows), photos stay in memory and the page says
  so, with the way to Chrome or Safari.
- **Limits:** 24 photos on the phone at a time, 10 MB each. JPEG, PNG and WebP are told by their first
  bytes, not by their name. HEIC gets its own help text.

## 30. One crop rule, stored relative to the photo

- **Choice:** a crop is `fill` or `fit`, a zoom in percent, and a middle in ten-thousandths of the photo.
  `placePhoto()` turns it into the part of the photo and the place on the paper. The editor, the wall, the
  bag and later the print file all use it.
- **Reason:** no pixels are stored, so a small preview and the full photo give the same print.
- **Sharpness** is worked out from the same result. Under 150 dots an inch the customer picks another photo,
  a smaller size or "Print anyway".

## 31. An own photo on a wall is a design with the address `photo-…`

- **Choice:** cropping a photo as a poster makes a "cut" with a random id. Its slug is `photo-<id>`, or
  `photo-wide-<id>` on its side. Walls, links, undo, the bag and the prices treat it like any design.
- **Links:** a shared link says only that a photo hangs there. On another phone that place is empty and the
  page explains why.
- **Rejected:** a second kind of print beside designs. Every wall rule would have needed two versions.

## 32. What the server does with photo prints so far

- **Permission:** an order with photos is refused without the tick "These photos are mine, or I have
  permission to print them." The deletion times stand next to it.
- **Message:** it counts pieces and never holds a caption, a note, the text of a request or a photo link.
- **Four photos for ₹49** are exactly four prints. The server refuses more.
- **Not yet:** nothing is uploaded or deleted, because demo orders are not saved. Upload with progress and
  retry, shrinking to 300 dots an inch and the 40 MB limit are Stage 6. The daily deletion is Stage 7.

## 33. The calendar is built and hidden

- `/customize/calendar` answers 404 and nothing links to it while `rules.calendar` is `null`. A price is all
  it needs. It was checked with a test price in a copy of the project.
- The week starts on Sunday, which is printed in red.

## 34. The live shop reaches the database only through SQL functions

- **Choice:** the app calls a short list of functions in `supabase/migrations` (`shop_catalogue`,
  `start_checkout`, `save_order` and others) and never a table. An order with its walls, prints, crops and
  history is saved in one transaction, or not at all.
- **Rights:** visitors can call one function, `shop_catalogue`. Everything else is for the server's secret key
  or for owners. The migrations take back every right that a Supabase project may hand out by itself, and the
  tests run with both the old and the new Supabase defaults.
- **No Supabase package:** `app/supabase/client.server.ts` calls about ten addresses with `fetch`.
  `@supabase/supabase-js` needs Node 22 and brings much more than that.
- **Rejected:** letting the browser talk to Supabase. The only thing it ever sends there is a photo.

## 35. One attempt makes one order

- **Choice:** the browser makes a random id when the order button is pressed, and keeps it in local storage
  until the order is saved. The database allows one order for each id. Two presses, two tabs or a lost answer
  all end in the same order.
- **Changing an order:** "Change my order" puts everything back in the bag. The new order cancels the old one,
  as long as the shop has not marked it as received. The customer can keep both.
- **After an order the bag is empty,** in the demo too.

## 36. How a photo reaches the shop

- **Choice:** the page makes each photo as small as its largest print needs (300 dots an inch), asks the server
  for an address that takes one file once, and sends the photo there. The server then reads the start of every
  file and compares its kind, size and pixels with what was announced. Only then is the order saved.
- **The whole photo is sent,** not only the crop, so the shop can still move it a little. The crop is stored
  beside it and `placePhoto()` cuts the print, as everywhere.
- **At 900 MB** the store takes no more photos. The order is saved, marked "photos on WhatsApp", and its message
  says that the photos follow in the chat.
- **Leaving the bag page stops the sending.** An order is never saved behind someone's back.

## 37. An order is a copy

- Titles, codes, places on the wall, crops and prices are copied into the order. Changing or removing a design
  later does not change what was ordered. Walls have versions for the same reason: publishing adds one.

## 38. The database decides who is an owner

- **Choice:** `owner_access()` answers "owner" only for a login that is on the `owners` list and that gave a
  code from an authenticator app. Every access rule uses it, so a page that forgets to check still shows
  nothing. The login sits in a cookie that scripts cannot read.
- **Rejected:** a list of emails in the settings. It would need a new build for each change.

## 39. Live pages are made at build time, orders read the database

- **Choice:** as in the demo, pages are made once and served as files, now with the data of the live database.
  Answers are kept for a minute, because a build asks for the same list on over 300 pages and the free plan
  counts every gigabyte.
- **So:** a new price shows after the next build. An order always uses the price of that moment, and asks the
  customer first when it is another one. Stage 7 starts a build when the owner publishes.
- **Pictures** of the present designs stay in the site itself. Those added in the portal will come from storage.

## 40. Not in Stage 6

- The tables `payments`, `print_templates` and `print_sheets` come with the screens that use them, in Stage 7.
- Limits checked on 30 December 2026: Supabase Free, Vercel Hobby and Turnstile are as the contract says.

## 41. A design can have its own price, and a wall has versions

- **Own price:** the usual price of a size is in the settings, and a design may have another one for each size.
  `priceWall()` and the order server both use it. What a print costs the shop is in a table that visitors
  cannot read.
- **Versions:** publishing a wall adds a version and never changes an old one. A link or bag from before says
  which version it was made with, or is taken for the first one. So a customer always gets the wall they saw.
- **A ready wall is rows of paper sizes,** not free places. That keeps it right with every gap, in every shop
  picture and for old links. A wall that was placed by hand is asked to be tidied up first.

## 42. Print files stay on the owner's computer

- **Choice:** the portal knows a file by its name, size and SHA-256. The planner asks for the folder, finds the
  files by their fingerprint and makes the PDFs in the browser. Nothing is uploaded. A file with the right name
  and another content is refused, so an old version is never printed by mistake.
- **What is stored of a new design:** three web copies of 400, 800 and 1600 px, made in the browser. The free
  plan has 1 GB for everything. Their names are random and never used twice, so they may be cached for a year.
- **PDFs are written by our own code** (`app/lib/sheet-pdf.ts`), as the hanging guide is. A page is exactly
  330.2 × 482.6 mm and asks the printer not to scale. Cut marks are outside the artwork.

## 43. The check of the cut only warns

- **Choice:** the browser looks at the last 4 mm of every side for a border or for small things on plain paper.
  It flags 71 of the shop's 307 pictures. The ones looked at were mostly right.
- It cannot read a picture, so the owner decides. A design that was never in the shop needs the tick "I looked
  at the cut line" before it is published.

## 44. The shop's pages change with a build

- **Choice:** a change in the portal is saved at once and shown by "Update the shop", one press after any number
  of changes. It calls the host's deploy hook (`REBUILD_URL`). If nobody presses it, the daily job does.
- **Rejected:** a build for every saved change. Each one takes minutes, and the free plan counts them.
- **Orders do not wait for it:** they always use the prices of that moment.

## 45. The daily job

- One address, `/api/daily`, called once a day by the host with `CRON_SECRET` in a header. Without it the answer
  is 401. The secret is compared in constant time.
- **Order of work:** first the files are deleted, then the record of them. When something fails in between, the
  next run finds the same files again. Every step can be repeated, because the host may call twice.
- **Failures** are written into `job_runs`, without anything about a customer, and shown on the first screen.
- **Backup:** once a week, four copies in a private store, plus one from the button. It holds orders, designs,
  walls and settings, not photos, logins or the list of PIN codes. `npm run restore-backup` puts one into an empty shop.

## 46. The money report counts money, not orders

- A payment counts on the day it came and a refund on the day it was given back. An unpaid order is never in it.
- Printing counts by sheet, with the price the sheet had on the day it was printed. Packing and courier are on
  the order and count in the month of its first payment.

## 47. The help pages know the rules, the owner makes the promises

- **Choice:** `/shipping`, `/returns`, `/privacy` and `/contact` take prices, days and deletion times from the settings, so
  they cannot be out of date. What the owner promises (how fast, which refunds, who sells) is their own text.
- Our starting texts are shown in the demo and offered in Settings. The live shop never publishes them by itself, and does not
  save a text that still has a gap. Where a text is missing, the page says so.
- They follow what articles about the E-Commerce Rules 2020 ask for: seller, address, complaints within 48 hours and
  a month, and refunds for goods that are damaged, wrong or late. The official text was not read, and no lawyer has seen them.
- The privacy page describes what the code does. Whoever changes that changes the page.

## 48. An order opens WhatsApp by itself

- **Choice:** the order button saves the order and goes straight on to the chat with the shop, with the message typed in. The
  owner asked for this on 30 December 2026. It replaces the link to tap in section 10 of the contract, and "Copy message", which
  stays only for a shop without a number.
- It happens once for each order. Whoever comes back finds "Open WhatsApp" on the order's page. WhatsApp lets nobody press Send
  for the customer, so an order still waits under "Awaiting message" until the owner sees the message.

## 49. The bag asks for the address

- **Choice:** street and town are asked for in the bag, next to the PIN code, and saved with the order. The owner asked for this on
  30 December 2026. It replaces "ask only for the first name and the PIN code" in section 10 of the contract. Without it a
  customer who only presses Send would never give an address.
- **Not in the message**, as section 10 says: the message travels inside a link, and links stay in browser histories. The portal
  shows the address with the order, ready to copy for the parcel.
- The daily job deletes it at the same times as the photos. Backups keep it for up to four weeks more, and the privacy page says so.
- The demo saves nothing, so an address typed there reaches nobody. Real orders need the live shop.

## 50. Five numbers and no visitor

- **Choice:** wall opened, first edit, wall added and WhatsApp opened are counted by day and wall in `event_counts`. The fifth,
  order saved, is counted from the orders. No id, no address, no time of day, so there is nothing to consent to or to leak.
- A thing counts once until the page is loaded again. Owners do not count while they are signed in.
- **Rejected:** an analytics service. It would see every visitor, and the host's own costs money.
- Anybody can send a count, so the numbers are a guide and not a proof. Counts are deleted after 400 days.

## 51. What a page may load

- **Choice:** every page has a Content Security Policy (`app/config/content-policy.ts`). The portal shows what strangers typed, so
  there only scripts with that answer's nonce run. It is sent by our own `entry.server.tsx`, which any host can run.
- The shop's pages are made in advance, so a nonce is not possible. Their policy is a `<meta>` tag, allows inline scripts and
  Cloudflare's check, and stops everything else.
- Portal pages are never kept by a browser or a server on the way (`no-store`).
- What the owner types into the order search is never in an address, because hosts log addresses.

## 52. Pictures and letters for a slow phone

- **Choice:** posters are WebP in two widths, 750 and 400 px. The JPEG stays for link previews only. On a phone, lists take the small
  one although a sharp screen could show more: it is a third of the size.
- The Tamil letters (196 KB) load only on a page that has some. The ₹ sign comes from a file of 5 KB.
- On a slow 4G line in an emulated phone, the main picture went from 3.0 to 1.9 s on the home page and from 5.5 to 1.5 s in the shop.

## 53. Vercel is the live host: free while only the owner tests, then Pro

- **Choice:** the owner chose this on 30 December 2026. No real customer orders before Pro: the free plan is not for shops.
- **Rejected:** Cloudflare. Its free plan allows 10 ms of processor time for a request, and saving an order took about 23 ms on
  a Mac. Its paid plan would need an adapter that nobody has written yet.
- The test runs in live mode from the start. A demo on a public address would open the real WhatsApp for orders it never saves.

## 54. Split posters have their own page

- **Choice:** one big picture on 4, 6 or 8 A4 sheets is a pack whose prints are all `sheet`. So the database, the bag, the prices and
  the portal needed no change. `/splits` shows each in a room, by collection, and `/packs` leaves them out.
- One line in `splits.json` makes a split: `npm run import-designs` cuts the file, and the sheets' names, codes and places follow from it.
- A wide picture goes on 4 × 2 upright sheets, because walls hang upright paper only.
- **Rejected:** cutting up posters that are sold singly. The owner does not want them twice, and their files are too small for it.
- **Rejected:** artwork from other shops. Only the owner's own pictures, or original files that a shop has given, go in here.

## 55. Split posters and collections from the catalogue are bundles

- **Choice:** the owner's catalogue of 31 December 2026 has 45 split posters and 45 wall collections. Each is one row in `bundles`, with its
  photos, its size on the wall and how many sheets it has. They are drafts without a price, and only owners see them.
- **Rejected:** making them walls, as in decision 54. A wall hangs upright sheets in centred rows. These also use sheets on their side at free
  places, and a wall needs a picture of every sheet, but the owner wants no print file on a public page.
- The owner sells some of these pictures singly too. That is their choice for this catalogue, and replaces the rejection in decision 54 for it.
- Ids are made from the catalogue's codes, so a second upload never makes a second draft. A single poster has the code of its A4 row.
- Its web copies take about 316 MB of the 900 MB at which the shop stops taking customer photos.
- On 31 December 2026 the owner also asked for the guide with a number on each sheet as the last picture, and for the layout of a poster's page.
  The guides were drawn for the print shop too: their small print names `Print-Files` and `Components.csv`. The page says the steps in its own words.

## 56. Sets are sold whole, at one price

- **Choice:** the owner asked on 1 January 2027 to price the 90 bundles and put them in the shop. A set in the bag is its address and a number.
  Its price is its own, never the sum of its sheets, and nobody changes what is in it. Its A6 prints do not count for the fewest A6 pieces.
- The prices follow the make: all sets with the same sheets cost the same. The portal sets them by make, under Sets.
- `shop_bundles()` is apart from `shop_catalogue()`, so pages without sets do not load them.
- An order keeps the sheets, the size and the price of a set as they were. Its picture and its print files come from the bundle, by its code,
  so never delete a bundle that was ordered. Archive it.
- `bundle_files` has the name, the size and the SHA-256 of each sheet's file. The files stay on the owner's computer. A sheet without a known
  file is still in the print plan, so a paid order never prints short.
- `/splits` shows the splits of decision 54 and those of the catalogue in one list. `/sets` has the wall collections, and every set has its page there.
- **Rejected:** letting customers swap sheets. The pictures of a set show exactly what is in it, and `/wall` is there for a wall of one's own.

## 57. Offers are rules of the shop, and gifts are lines of the order

- **Choice:** the owner asked for offers on 1 January 2027 and approved these: the four Ultimate sets at ₹999, a crossed-out price on the larger
  sets, 5 surprise Polaroid-style prints from ₹349, 2 mystery A4 posters from ₹749, 4 prints of one's own photos from ₹999, 12 A6 posters for
  the price of 10, and ₹50 off the next order for a photo of the wall. All are in `rules.offers` and can be changed or switched off in Settings.
- **The crossed-out price is real.** It is what single posters of the same sizes cost today (`pricedSingly()`), and it only shows from ₹50 of
  saving. The owner first asked for ₹1,299. It was never charged, so it would have been a made-up price.
- Amounts count after the savings and without delivery, so a saving can never earn the next gift by itself. The four photos do not count towards
  their own offer.
- **The server picks the gifts** when it saves the order, and only the portal shows which ones. A mystery poster is a poster line at ₹0, and a
  surprise print is a line of the kind `gift`. So the print plan, the sheets and the backup have them without rules of their own.
- `pickGifts()` takes designs whose print file the planner knows, first from the collections the customer bought from, and never one that is in
  the order. Gods and actresses are only given to people who bought such a poster: they are no surprise for just anybody.
- **The photo of the wall is done by hand.** The customer sends it in the chat, and the owner types the ₹50 as a discount on the next order.
  **Rejected:** codes. They need a table, limits and a field in the bag, for an offer of a few orders a month.

## 58. A page gets only the posters it shows

- **Choice:** the catalogue grew from 331 to more than 1,000 posters. Every page of a poster held the whole list, 189 KB, which would have been
  about 600 KB on more than 1,000 pages. Now it holds its own poster and the ones shown with it. The bag gets `lighter()` posters, and lists draw the
  first 60 and a button for more. The search still looks through all of them.
- The menu and the home page show the 14 biggest collections. All of them are on `/collections` and in the shop.
- **Rejected:** pages of a list with numbers. The filter and the search work on the whole list at once, and Back returns to the same place.

## 59. Pages for what people search

- **Choice:** the owner asked on 1 January 2027 for the best possible search results. A person, a team, a car or a style has a page of its own
  (`/posters/<topic>`) as soon as four posters name it in their title or in the owner's search words. Nobody has to guess who is on a
  poster, and a page comes and goes by itself. The list is `app/data/topics.ts`.
- Words that mean two things are left out: "Thala" is Ajith and Dhoni, "Shelby" is a man and a car.
- **Facts for search engines** (`app/lib/structured-data.ts`) say only what the page says too. There is no rating, because there are no reviews,
  and no delivery area, because Google takes no region in India: it would read "all of India", and we deliver in Tamil Nadu only.
- **Pictures have our own address** (`/pictures/<id>/<width>/<name>.webp`). The store sends `X-Robots-Tag: none` with every file, which keeps them out of
  image search. The address must stay: search engines and shared links know it. Only the three web widths can be had this way.
- The guides take every price and size from the rules, and link only to pages that exist. The paper is in `app/lib/shop-words.ts`.
- **Rejected:** `llms.txt`. Google says that it does not use it, and our pages are plain HTML that every assistant can read.
- **Rejected:** counting visitors with Google Analytics or Clarity. The privacy page promises that nobody is followed.
- **Rejected:** a page for every mix of theme, size and town. Search engines treat such copies as spam, and they help nobody.

## 60. Packs, split posters and wall collections are one place in the menu

- **Choice:** the owner found the menu too full and the search out of reach. The bar has four names now: Posters, Packs & sets, Build a wall, Your
  photos. The three kinds keep their addresses, and tabs on top of each page lead to the other two.
- The search is a field in the bar on a laptop, and a tab in the bar at the bottom of a phone.
- The collections in the shop are one row with pictures that moves sideways. 38 names in four rows of grey were too much to read.
- "Every size, side by side" became the size tool: all prints to scale on the left, and a wall to try them on at the right. It is also a page.

## 61. The owner's story stands in the code, and what they promise stays in Settings

- **Choice:** on 1 January 2027 the owner sent the facts about the shop. The story on `/about`, the paper (300 GSM board) and the Instagram address are in the
  code, because they hardly change and the page is built around the story's first line. The stall, its hours and the returns are in Settings, where the
  owner can change them without us.
- "Who sells here" in Settings is the legal name and address. It is on the contact page only, so that the story does not stand in its place.
- The paper's finish is "neutral, neither matte nor glossy", in the owner's words of the same day.
- Prints of a customer's own photos cannot be returned. That is in the code, because the bag says it too, before anyone orders.
- The owner puts wrong names right in the portal, one poster or set at a time. The address keeps the old name. **Rejected:** a list to rename many at once:
  the owner did not want it.

## 62. Wall collections open the home page, and the gifts stand under the price

- **Choice:** on 2 January 2027 the owner asked for the collections in the spotlight, for a lower price on them, and for the free delivery and
  the free prints where nobody misses them. The home page starts with one wall at a time (`SPOTLIGHT` in `app/routes/home.tsx`), six more stand below it
  (`MORE_WALLS`), and the turning room of posters comes after them. This replaces the order of decision 23.
- The spotlight and the page of a set say what the set earns alone, from `quoteBag()`, like the bag. What the gifts are worth is what they cost in the shop
  today. **Rejected:** a round number such as "worth ₹150", and a higher crossed-out price: decision 57 still holds.
- Under the least that we deliver, the page names the amount where gifts start, and not how much is missing. Two amounts would confuse.
- On a laptop the button of a set stands above the gifts, on a phone it stays in reach at the bottom.
- A collection without one picture in its middle is a list of posters, each with its place in the guide picture. Its `configuration` is "10 separate posters".
- 58 collections were put together from single posters in the shop that day. Their codes start at 101, so the numbers of the owner's catalogue stay free. Each is a
  row in `bundles` like the others, and its `bundle_files` are those of its single posters. What is in them was fixed when they were made: a change of a poster does not change them.
- Collections with the same sheets cost the same, old or new, so 35 older ones became cheaper too.
