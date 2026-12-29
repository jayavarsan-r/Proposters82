# Master build prompt: Pro Posters

You are the product designer, frontend engineer, backend engineer and tester for Pro Posters, a small print shop in Tamil Nadu that sells through Instagram. Build the complete online store and the private owner portal in this repository.

This file is the full contract. It replaces any earlier prompt or spec for this project.

## 1. How to work with me

- I own the shop and I am a software developer. Talk to me as one: be brief and technical, and skip the basics.
- Before each stage, give me a short plan: files, data types, main decisions and any new package with the reason for it. Then build without waiting, unless a decision is costly to undo.
- Build in the eight stages in section 13. **Do only one stage at a time.** Stop after each one.
- At the end of every stage, report: what changed, the commands to run it, the real output of type check, lint, unit and browser tests, known gaps, and the parts of the code I should review first.
- Before you write code, look at every picture in `docs/design/`. They are the approved design.
- Create `CLAUDE.md` in the first stage with the project rules, commands and current stage. Update it after each stage.
- Work on one git branch per stage, with small commits that each do one thing. Do not merge; I review and merge.
- Record any choice that is hard to change later in `docs/decisions.md`: the choice, the reason and what was rejected.
- If something here is unclear, choose the simpler option, tell me in one line and continue. Ask me first only if the choice costs money or cannot be undone.
- Work without passwords or keys until Stage 6. Until then, use demo data and show a small "Demo data" label.
- Never say something is tested, deployed or sent unless you really did it.

## 2. What we are building

A shopper sees a poster wall in an Instagram Reel, opens that exact wall, swaps any print, sees whether it fits their desk or bed, and sends the order on WhatsApp. No login. No card payment on the site.

Three things must be better than at other poster shops:

1. **Real size and fit.** Every wall shows its size in centimetres and says in plain words whether it fits.
2. **Easy hanging.** Every wall comes with a numbered hanging guide.
3. **Original design.** Local Tamil themes and lettering, not copied film or brand images.

Three kinds of customer must finish an order without help: one who wants a single poster, one who wants a ready wall, and one who wants to print their own photos.

Not in this version: online card payment, customer accounts, courier automation, AR, AI-made designs, frames and A5.

## 3. Print sizes (exact, do not change)

Store every size as a whole number in hundredths of a millimetre, so 77.75 mm is 7775. Never store centimetres, pixels or decimals. All print files are 300 DPI and are printed at 100%.

| Item | Size, width × height (mm) | Pixels |
| --- | --- | --- |
| Sheet, A3+ | 330.2 × 482.6 | 3900 × 5700 |
| A3 poster | 297 × 420 | 3508 × 4961 |
| A4 poster | 210 × 297 | 2480 × 3508 |
| A6 mini | 105 × 148.5 | 1240 × 1754 |
| Polaroid-style card, upright | 54.6 × 77.75 | 645 × 918 |
| Photo area on the card, upright | 46.6 × 62 | 550 × 733 |
| Photo strip, wide (sold on the site) | 42.2 × 140 | 498 × 1654 |
| Photo strip, slim (bonus item only) | 25.2 × 140 | 298 × 1654 |
| Calendar card | 104.7 × 115.9 | 1237 × 1369 |

**Polaroid-style card, upright:** 4 mm border on the left and right, 3.6 mm at the top, 12.15 mm at the bottom. The caption goes in the bottom border.

**Photo strips:** four photos and a caption. Use these as the starting template, and keep them editable in the portal.

| Strip | Each photo (mm) | Side border | Top border | Gap between photos | Bottom space |
| --- | --- | --- | --- | --- | --- |
| Wide | 36.2 × 28 | 3 | 3 | 3 | 16 |
| Slim | 19.2 × 28 | 3 | 3 | 3 | 16 |

**One A3 size only.** The site sells true A3, 297 × 420 mm, so it fits normal A3 frames. Keep a 280 × 420 mm poster template in the portal, switched off.

Posters have no bleed. Before a design is published, the portal must show a cutting preview and warn if text or a border sits within 4 mm of the edge.

## 4. Prices and rules (starting values, all editable in the portal)

Store money in paise as whole numbers. Show it as ₹249, with no decimals.

| Item | Price | Rule |
| --- | --- | --- |
| A4 | ₹79 | Any quantity |
| A3 | ₹99 | Any quantity |
| A6 | ₹20 each | At least 6 in the bag |
| Polaroid-style | ₹15 each | At least 10 in the bag |
| Photo strip, wide | ₹33 each | At least 3 in the bag |
| Add 4 of your photos | ₹49 | Polaroid-style, only with an A3, an A4 or a wall; no minimum |
| Custom design | Quote needed | Never show ₹0 |
| Photo calendar, 12 cards | No price yet | Hidden until I set a price in the portal |

**Ready walls**

| Wall | Code | Prints | Size | Price |
| --- | --- | --- | --- | --- |
| Pit Lane | PITLANE | 1 A3 in the centre, 2 A4 at the sides | 79.7 × 42 cm | ₹249 |
| Mini Grid | MINIGRID | 6 A6, three across and two down | 39.5 × 33.7 cm | ₹120 |
| Double Feature | DOUBLE | 2 A3 side by side | 63.4 × 42 cm | ₹198 |

Pit Lane is ₹257 for the separate prints, less an ₹8 set saving. Keep the saving when a design is swapped. Remove it, and say so, when a size changes or a print is removed.

**Delivery**

- Deliver only to Tamil Nadu for now, because the shop has no GST number. Check the PIN code against a stored official list of PIN codes and states, not by its first digits. Puducherry is not Tamil Nadu.
- Delivery costs ₹49 and is free from ₹349.
- The minimum order for delivery is ₹199. Below that, say how much more is needed.
- Stall pickup is free and has no minimum.

## 5. Design direction: "Painted wall"

The look comes from Tamil Nadu house walls: a light colour above, a dark red-oxide band below. **Posters hang on the light wall. Every control sits in the dark band.** Home, Wall Studio and the photo editors all follow this. A visitor must recognise the shop from a screenshot with the logo covered.

Match the pictures in `docs/design/`:

| File | Screen |
| --- | --- |
| `01-home-phone.png` | Home at 390 px |
| `02-home-laptop.png` | Home at 1440 px |
| `03-shop.png` | Shop |
| `04-wall-studio.png` | Wall Studio |
| `05-photo-strip-editor.png` | Photo strip editor |
| `06-bag.png` | Bag |
| `07-order-saved.png` | Order saved |
| `08-owner-portal.png` | Owner portal |

**Colours**

| Name | Hex | Use |
| --- | --- | --- |
| Wall | `#8FCBC2` | Light wall behind posters |
| Pale wall | `#E4F1ED` | Bag, forms, owner portal |
| Red oxide | `#7B2C21` | Dark band, large titles |
| Deep oxide | `#5A1E16` | Bottom bar, sticky footer |
| Desk edge | `#3B1610` | The thin line where wall and band meet |
| Marigold | `#F5C23D` | The one main action on a screen |
| Cream | `#FFF3DC` | Text on red oxide |
| Ink | `#14312D` | Text and lines on light colours |

Text on marigold is `#2A0F0B`. Marigold is for the main button, the current tab and small highlights on oxide only. Never use it for body text on the light wall.

**Type.** Use one family, Anek Tamil, for Tamil and English. Self-host it with `@fontsource-variable/anek-tamil` and import its `standard.css`, which has weight and width. The CSS family name is `Anek Tamil Variable`.

- Wall names are painted large on the wall: weight 800, about 90 px on a phone and up to 250 px on a laptop, tight line height.
- Page titles are 56 to 72 px on a phone. Body text is 16 to 18 px, never smaller than 16 px.
- The wordmark is "Pro Posters" at weight 800 and 125% width.

**Layout**

- Phone margins are 16 px. The laptop content limit is 1440 px with 40 px margins.
- On a phone, the main button is visible without scrolling at 390 × 844 px.
- Phones have a bottom bar with Shop, Wall, Custom and Bag. Hide it inside the editors.
- Posters keep square corners, a small paper shadow and no frame. Never crop a poster in the shop.
- Buttons have a 4 px radius and are at least 44 px tall. Main buttons are 56 to 58 px.
- Separate rows with thin ink lines. Do not put everything in cards.

**Movement**

- On the first visit, the hero posters settle onto the wall one after another, 90 ms apart and 280 ms each. This happens once.
- A swapped print slides into its place in 200 ms. Other changes are instant.
- With reduced motion turned on, nothing moves.

**Never use:** gradients, glass effects, glowing shadows, pill-shaped cards, emoji as icons, stock photos, fake reviews, countdowns, "only 2 left", sliding banners, chat bubbles that cover buttons, or lines like "Elevate your space".

**Words.** Short, friendly and exact. Name the action: "Build this wall", "Add wall to bag", "Save order, then WhatsApp". An error says what happened and what to do next. Say "Polaroid-style", never just "Polaroid".

**Design check for every screen.** Take screenshots at 390 and 1440 px, put them beside the matching picture, write down the differences and fix them. Also check 360 and 768 px. Compare colours, title size, poster size, spacing and the position of the main button. Do this before you tell me a stage is finished.

## 6. Demo artwork

Use the eight original posters in `assets/demo-posters/`: Night Session, Valaivu (Bend), Tyre Study, Ghats at Dusk, Mazhai (Rain), Kaapi, Kolam and Town Bus. Their lettering is already converted to shapes, so they look the same everywhere. Use `assets/demo-photos/` as sample customer photos.

Make four more posters in the same flat, bold style, for 12 in total. Everyday Tamil words and local scenes are welcome. Do not use film stars, film titles or dialogue, team names, brand logos, real race numbers with their team colours, or characters from films, comics or anime.

Demo collections: Motorsport, Tamil Lettering, Local Life and Nature. Hide a collection that has no designs.

## 7. Pages

| Page | Address | Must have |
| --- | --- | --- |
| Home | `/` | Pit Lane as the first shoppable wall; new prints; photo prints; how ordering works; stall details |
| Shop | `/shop`, `/collections/:slug` | Search, filters, two columns on a phone and four on a laptop |
| Product | `/product/:slug` | Artwork, real size in cm, price, "Add to bag", "Try on my wall" |
| Walls | `/wall` | Three ready walls and "Start empty" |
| Wall Studio | `/wall/:slug` | The editor in section 8 |
| Your photos | `/customize` | Section 9 |
| Bag | `/cart` | Section 10 |
| Order saved | `/order-sent` | Reference, "Open WhatsApp", "Copy message", "Change my order" |
| Help | `/shipping`, `/returns`, `/privacy`, `/contact` | Real policy text, seller name and address, grievance contact |
| Owner portal | `/admin` | Section 11 |

- Tapping a print on the home page opens Wall Studio with that print selected.
- Search finds titles, Tamil and English spellings, SKU numbers and wall codes. Typing PITLANE opens the Pit Lane wall.
- Search and filters stay in the page address. Back returns to the same place in the list.
- An empty search offers "Clear filters" and "Ask us to make it".
- Published walls and products have their own title, description and share picture. Keep the bag, order and admin pages out of search engines.

## 8. Wall Studio

This is the heart of the shop. Draw the wall as SVG and use Pointer Events. Keep all size and fit calculations in one separate module with no screen code in it.

**What the customer can do**

1. The wall opens finished. Ask nothing first.
2. Tap a print to see its name, size and price, with Size, Move, Copy, Remove and swap choices.
3. Swap shows only designs that fit that space, plus "Use my photo". Keep the old print until a new one is chosen.
4. Choose a gap of 2, 4 or 6 cm on ready walls.
5. Tell us what the wall is going above: study desk, single bed, sofa or door, or type the width and height. The chosen item fills in an editable width.
6. "Arrange freely" makes a copy that can be moved around. Ready walls stay locked until then.
7. Undo and Redo, 30 steps. Save named drafts on the phone.
8. "Send to my WhatsApp" shares a link that holds the layout. The link never contains photos, names or addresses.
9. Download the hanging guide.

**Rules**

- Measure from the top left of the wall. Zooming and panning never change a saved size.
- Use one scale for width and height. Never stretch a poster.
- Prints cannot overlap or leave the wall. A bad drop goes back to its old place with a short reason.
- If a set does not fit, say by how much: "0.1 cm too wide".
- A new print goes into the first free space. If there is none, say so. Never stack prints invisibly.
- Everything that can be dragged also works by tapping, with 5 mm arrow buttons and with the keyboard.
- On a phone, two fingers zoom and pan. The selected print and the main button are never covered by a sheet.
- Offer the wall colours blue-green, white, warm clay and sage. Say that real colours can differ.
- If a design is retired or a price changes, tell the customer before it goes into the bag.

**Hanging guide.** One A4 PDF with numbered rectangles, each print's size, the gaps, and the distance of each top-left corner from the starting point in centimetres. Add a text list and one tip: mark the starting point with removable tape. Do not include customer photos.

**Instagram's browser.** Most visitors arrive inside Instagram. If photo upload or saving fails there, explain in one line how to open the page in Chrome or Safari, and keep the layout in the link.

## 9. Your photos

The same crop must be used on the wall, in the bag and in the final print file. Write one crop function and use it everywhere.

- **Photo posters** in A3, A4 and A6. Fit shows the whole photo with margins. Fill covers the paper and can be moved and zoomed.
- **Polaroid-style prints.** Choose many photos at once, crop each one, add a caption and set copies per photo.
- **Photo strips.** Four numbered spaces. Reorder by dragging or with Move up and Move down. The same photo can repeat. Do not allow an empty space.
- **Design request.** Format, photos, text, style, colours and notes. It shows "Quote needed".
- **Photo calendar.** Twelve cards, one photo per month, with a correct month grid for the chosen year. Build it, but keep it hidden until I set a price.

**Photo rules**

- Accept JPEG, PNG and WebP, up to 10 MB each and 24 photos per order. After shrinking, one order can upload at most 40 MB. Give simple help for iPhone HEIC photos.
- Read the photo's rotation correctly.
- Work out the print sharpness from the cropped area. Below 150 PPI, offer another photo, a smaller size or "Print anyway". The target is 300 PPI.
- Keep photos on the phone until the customer saves the order. Do not put photos in local storage.
- Before upload, the customer confirms they have the right to print the photo and sees when it will be deleted.
- Count physical pieces, not photos: "3 strips, 4 photos each".

## 10. Bag and WhatsApp order

- Each wall stays one group with its picture, size and an Edit button. Editing replaces the same group.
- Show prints, delivery, the known total and "Quote needed" lines separately. Show how much more is needed for the minimum order or for free delivery.
- Offer "Add 4 of your photos for ₹49" when the bag has an A3, an A4 or a wall.
- Ask only for the first name and, for delivery, the PIN code. The full address comes later on WhatsApp.

**Order steps**

1. The server works out every price again. If anything changed, show it and ask the customer to accept.
2. Upload only the photos that are needed, with progress and retry for each one.
3. Save the order in one step and give it a random reference such as PP-7K2M9Q. Pressing the button twice makes only one order.
4. Show "Open WhatsApp" as a normal link that the customer taps.

The link must be `https://wa.me/<shop number>?text=<encoded message>`. The shop number uses the country code and digits only, and comes from the portal settings. Never build the link without the number.

Message example:

> Hi Pro Posters! I'd like Pit Lane and 4 photo prints, reference PP-7K2M9Q. ₹347 with delivery. Delivery PIN 600001. Could you confirm the final amount and date?

- Long orders send only the reference, piece counts, total and whether a quote is needed.
- Never put photo links or a full address in the message.
- A saved order starts as "Awaiting message". It is not a sale until I mark payment as received.
- If saving fails, keep the bag and say clearly that the order was not saved.
- Keep a simple contact page working even if the database is down.

## 11. Owner portal

It must work well on my phone. The first screen answers three questions: who needs a reply, whose payment needs checking, and what must be printed.

**Orders.** Search by reference, date and stage. Show the wall map, sizes, crops, captions and notes, and let me download photos. Record payment, delivery charge, courier number and private notes.

Stages: Awaiting message → Received → Quoted → Confirmed → In production → Packed → Shipped or Ready for pickup → Delivered. An order can be cancelled at any stage with a reason. Track payment separately as unpaid, paid or refunded.

- Do not allow "In production" until payment is marked as received.
- Custom designs also need approval of the latest proof. If the design changes, cancel the approval.
- If a photo is missing, flag the order and block printing.

**Catalogue.** Add designs with title, SKU, sizes, price, cost, tags, Tamil and English search words and a description for blind users. Upload many at once. Draft, publish and archive. Old orders keep the design they were made with.

**Walls.** Build a wall in the same studio, name it, give it a code, preview it on a phone and copy its Reel link. Publishing makes a new fixed version, so old links still work.

**Settings.** WhatsApp number, prices, delivery rules, minimum order, print templates, policy text and photo deletion times.

### Print sheet planner

This saves me money, so build it carefully. All printing is on A3+ sheets of 330.2 × 482.6 mm.

| Template | Pieces on one sheet | Cost |
| --- | --- | --- |
| A3 | 1 A3, 3 slim strips, 4 cards | ₹25 |
| 280 mm poster (switched off) | 1 poster of 280 × 420, 3 wide strips, 4 cards | ₹25 |
| A4 | 2 A4, 4 cards | ₹24 |
| A6 | 8 A6, 4 cards | ₹25 |
| Wide strips | 21 wide strips, 7 across and 3 down | ₹25, to confirm |
| Cards | 32 Polaroid-style cards on their side, 4 across and 8 down | ₹25, to confirm |
| Calendar | 12 calendar cards, 3 across and 4 down | ₹25, to confirm |

- Collect paid prints that are waiting, and use the fewest sheets.
- Put Polaroid-style cards into the free spaces on A3, A4 and A6 sheets first. Use a full card sheet only when needed.
- On A3, A4 and A6 sheets, turn the cards on their side in one row of four at the bottom.
- Turn A4 prints on their side, one above the other. Turn A6 prints on their side, two across and four down. Both fill 297 × 420 mm above the cards.
- Slim strip spaces are free extras. Leave them empty unless I choose to fill them.
- Keep at least 4 mm from the sheet edge. Let me change this for my printer.
- Show a preview, then make one PDF per sheet at exact size with thin cut marks outside the artwork.
- Give me a list that says which piece belongs to which order and wall position.
- Show the number of sheets and the printing cost for the day.
- Make the PDF in the owner's browser, not on the server, so it stays within the free limits and can use the print files on my computer.

**Money report.** Amount received, less refunds, printing, packing and courier. Never count unpaid orders as income.

## 12. Technology, safety and privacy

**Stack.** TypeScript in strict mode, React, React Router in framework mode on Vite, Zustand for drafts, Zod for checking data, CSS with design tokens, Vitest and Playwright. Supabase holds the database, owner login and files. Keep other packages few.

**Free services only.** Use nothing that needs a payment or a card.

| Need | Service | Free limit to design for |
| --- | --- | --- |
| Hosting and server code | Vercel Hobby, on the free `vercel.app` address | 100 GB transfer, 1 million function calls and 4 CPU-hours a month |
| Database and owner login | Supabase Free | 500 MB; pauses after a week without activity; no automatic backup |
| Files | Supabase Storage | 1 GB stored; 5 GB downloads and 5 GB cached downloads a month |
| Daily job | Vercel Cron | Once a day, at any minute of the chosen hour |
| Bot check | Cloudflare Turnstile, free plan | Load it only on the order step |

Check these limits again before Stage 6 and tell me about any change.

**Vercel is for building and testing.** Its terms allow the Hobby plan only for personal or non-commercial use, and this is a shop. So:

- Keep all Vercel-specific code in one folder: the adapter, the cron entry and the headers. Everything else uses standard Request and Response objects.
- Do not use Vercel Blob, Vercel's image optimisation or its other stored-data products.
- Read the site address from one setting, never from the code.
- In Stage 8, stop and ask me which host to go live on: Vercel Pro, or Cloudflare's free plan. Moving must not touch shop code.

**Stay inside the free limits**

- Pre-render the home, shop, product and wall pages, or cache them at the CDN, so most visits run no server code. Refresh them when I publish a change.
- When I add a design, make its WebP previews in my browser at 400, 800 and 1600 px wide. Store only these, with long cache times.
- Keep full-size print files on my computer, because they would fill 1 GB. The portal stores each file's name, size and SHA-256 checksum. The print planner asks me to choose the folder, matches the files and refuses a wrong one.
- Before upload, shrink each customer photo in the browser so that its cropped area is at most 300 PPI at the chosen size. Never enlarge it.
- Send photos straight from the browser to private Supabase Storage with a signed upload link, not through a Vercel function.
- Show used storage in the portal. Warn me at 700 MB. At 900 MB, stop new photo uploads and ask the customer to send photos on WhatsApp after saving the order.

**Structure.** Keep price, fit, crop, sheet planning and order-stage rules as separate modules with their own tests. Use one data interface with two versions behind it: demo data, and Supabase. A setting called `APP_MODE` is either `demo` or `live`. Demo mode shows the "Demo data" label, stays out of search engines, saves no orders and has no owner portal login. Live mode must stop with a clear error if keys are missing, and must never fall back to demo data or a demo login.

**Main tables.** collections, products, variants, print_templates, walls, wall_versions, checkout_sessions, assets, customizations, orders, order_items, order_walls, payments, order_events, print_sheets, settings.

**Safety**

- Work out all prices on the server. Never trust a price from the browser.
- Turn on row-level security for every table. Visitors read only published catalogue and wall data.
- Only invited owners can open the portal, with a second login step and an allowed list. Explain how to create the first owner.
- Keep customer photos in a private store with random names. Open them only through short-lived links for the owner.
- Check each upload's real file type, size and dimensions. Use Cloudflare Turnstile and limits on repeated requests.
- Keep secret keys on the server. Provide `.env.example` with empty values and never commit real keys.
- Record who changed an order and when.

**Privacy**

- Delete photos from unfinished orders after 24 hours, from unconfirmed orders after 7 days, and 14 days after delivery or cancellation. Run this in the one daily job, protect it with a secret, make it safe to run twice, and record failures.
- Do not put names, PIN codes, notes or photos in analytics or logs.
- Count only these: wall opened, first edit, wall added, order saved, WhatsApp opened.
- Back up orders and products once a week in the same daily job, because the free database plan has no automatic backup. Keep the last four copies in private storage, and add a "Download backup" button so I can keep one outside Supabase.

**Quality**

- Works at 360, 390, 768 and 1440 px, at 200% zoom, and by keyboard alone.
- Good contrast, visible focus, labels on every field and picture descriptions.
- Long Tamil titles never break the layout.
- The main picture appears within 2.5 seconds on a normal phone connection. Load the editors only when they are opened.

## 13. Build stages

1. **Foundation.** Project setup, `CLAUDE.md`, design tokens, font, demo data, sizes, prices, fit rules, delivery rules and unit tests. Also build the home page for phone and laptop to match the pictures, and prepare the Vercel setup so I can deploy in demo mode.
2. **First full path.** Open Pit Lane, swap one print, add the wall to the bag and see the WhatsApp message, all with demo data.
3. **Shop.** Search, filters, product pages, collections, wall codes and all three walls.
4. **Full Wall Studio.** Free arranging, gaps, fit check, undo, drafts, share link, wall colours and hanging guide.
5. **Your photos.** Crops, Polaroid-style prints, strips, photo posters, design requests and the hidden calendar.
6. **Real orders.** Supabase database, login and storage, private uploads, saved orders and server prices. Use SQL migrations kept in the repository, test the row-level security rules, and list the accounts and environment variables I must set up.
7. **Owner portal.** Orders, catalogue, walls, settings, print sheet planner, money report and daily cleanup.
8. **Finish.** Real phone checks, speed, accessibility, security review, policy pages, setup guide, owner guide, the choice of live host and going live.

## 14. Results the tests must match

| Test | Correct result |
| --- | --- |
| Pit Lane size and price | 797 × 420 mm, ₹249 |
| Pit Lane positions from its top left | A4 at (0, 61.5), A3 at (250, 0), A4 at (587, 61.5) mm |
| Mini Grid size and price | 395 × 337 mm, ₹120 |
| Double Feature size and price | 634 × 420 mm, ₹198 |
| Pit Lane on a wall 900 mm wide | Fits, with 51.5 mm free on each side |
| Pit Lane on a wall 796 mm wide | Does not fit, 1 mm too wide |
| Pit Lane with a 2 cm and a 6 cm gap | 757 mm and 837 mm wide |
| Pit Lane, delivered | ₹249 + ₹49 = ₹298 |
| Pit Lane and 4 added photos, delivered | ₹298 + ₹49 = ₹347 |
| Pit Lane and 3 strips, delivered | ₹348 + ₹49 = ₹397 |
| Bag of ₹349 | Free delivery |
| Mini Grid alone, delivered | Blocked: add ₹79 more |
| Mini Grid alone, stall pickup | Allowed, ₹120 |
| 9 Polaroid-style prints alone | Blocked: add 1 more |
| 10 Polaroid-style prints | ₹150 |
| Pit Lane and a design request | ₹249 plus "Quote needed" |
| Sheets for one Pit Lane | 1 A3 sheet and 1 A4 sheet, ₹49, with 8 free card spaces |
| Sheets for 9 A6 | 2 sheets |
| Order button pressed twice | One order |
| Price changed before saving | Customer must accept the new price |
| A visitor opens a private photo or order | Refused |
| Live mode with a key missing | Build or start fails with a clear error |
| Daily job called without its secret | Refused |
| Photo upload when 900 MB is used | Blocked, with the WhatsApp option shown |
| Zooming, turning the phone or resizing | No saved size changes |

## 15. Start now

Read this whole file and look at every picture in `docs/design/`. Then:

1. Give me the short plan for Stage 1.
2. Build Stage 1 only.
3. Run the tests and do the design check from section 5.
4. Stop. Show me the results and the command to open the site on my phone over the local network.
