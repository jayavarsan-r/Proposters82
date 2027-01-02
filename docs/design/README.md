# The look: dark hall, white shop

A quiet off-white shop with near-black panels and one orange. The posters bring every other colour. It
replaced "white wall" on 30 December 2026, after the owner found that one plain and asked for a modern
site with life in it.

`home`, `menu`, `builder`, `photos`, `collections`, `collection`, `packs`, `shop`, `product`, `room`, `walls`, `wall`,
`guides`, `guide`, `size-tool`, `photo-check`, `about`, `your-photos`, `cards`, `strip`, `poster`, `request`, `bag`, `sending`, `saved`, `shipping`, `returns`, `privacy` and `contact`, each as `-phone.png` (390 × 844) and `-laptop.png` (1440 × 900), are the reference pictures.
The owner portal has its own: `portal-today`, `portal-order`, `portal-print`, `portal-design`, `portal-wall`, `portal-settings` and `portal-money`.

## Ideas that must stay

1. **The first thing is a whole wall in a real room**, with its name, its price and what comes free with it (`WallSpotlight`).
   The next wall comes by itself, until someone picks one. No star and no theme owns the first screen. The names of the
   walls stand on the sofa or the desk in the picture, never on a poster.
2. **Then a round room full of posters, for those who pick their own.** It turns slowly and is lit by the posters themselves.
   After every poster of a theme has gone by, the next theme comes. Below it is the wall builder, in a photo of a real
   room, with the studio's own rules: you can build a wall before you read about it.
3. **Posters are shown on real walls, to scale.** Every room in `app/lib/rooms.ts` has a measured wall. A
   poster's page shows it in three of them, in the chosen size.
4. **Everything can be changed.** Add, remove, swap or resize a poster and the wall lines up again.
5. **A picture that moves must say something.** The parcel drives to the house because delivery is free,
   the chat shows how an order goes.
6. **The shop's name is made of posters**, in the footer and nowhere else.
7. **Your own photos leave the phone.** Small prints lie beside a phone at true size, posters hang in a
   room. The photos are of ordinary days, never of film stars.
8. **An offer shows what is in the parcel.** Five fanned prints, two posters that nobody can make out, twelve small ones of
   which two are free. The panel is dark, so nobody misses it, and has an orange tile. The page of a set has its own, right under the
   price: what comes with this set, and how little more brings the next gift. No countdown, no sticker.
9. **Sizes are tried, not read.** All prints stand on one line to scale, and beside them they hang over a desk, a bed, a sofa or
   a door, with a ruler, a price and a way into the studio.
10. **A photo editor is a dark table with the real print on it.** The light on the table is the customer's own
   photo, blurred. The print has its true borders, and you drag the photo right on it.

## Colours

| Name | Hex | Use |
| --- | --- | --- |
| Ink | `#0D0D0E` | Text, dark panels, chosen option |
| Accent | `#FF5A1F` | Main button, savings, one panel. Text on it is always ink |
| Surface | `#F3F2F0` | Picture areas and light panels |
| Paper | `#FFFFFF` | Pages |
| Muted | `#5F5D5A` | Help text |
| Rule | `#E3E1DE` | Hairlines |
| Edge | `#8C8986` | Borders of fields and choices |

To change the accent, change one line in `app/styles/tokens.css`. Wall colours, only inside the studio's
wall: White, Sand, Clay, Sage, Mist.

## Type

Instrument Sans. Headings: weight 700, narrow (78%), tight, large. Body: 17 px, never under 16 px. Anek
Tamil supplies Tamil letters and the ₹ sign.

## Layout

- Panels with round corners, a few pixels from the edge of the screen. The header floats above them.
- Laptop: "Posters" and "Packs & sets" in the header open menus with pictures, by mouse, touch or keyboard, and the search is a
  field in the header. Phone: one button opens everything on a full dark screen, and the search is in the bar at the bottom.
- Many choices of one kind, such as 38 collections, are one row with small pictures that moves sideways, never rows of grey names.
- The mark is three posters on a wall. Under the mouse they change places.
- Phone: a dark bar at the bottom. The main button stays in reach on poster, wall and bag pages.
- Laptop: the picture on the left, the choices on the right.
- One orange button per screen. Everything beside it is outlined or a plain link.
- Posters on a wall have square corners and no frame. In lists their corners are slightly round.
- A long list of posters is one stop for the Tab key. The arrow keys move inside it (`useOneStop()`).

### The help pages

- A dark panel with the answer as its headline and a picture that says it without words: the parcel on its way, a bent print and
  the new one, a photo that fades away, a chat. Below it every question has its answer beside it, between thin lines.
- Prices are as large as a headline, because they are the question. The page ends with one way to ask us.

### The portal

- The same colours and type, without the hall and without movement: it is for work.
- Phone: the dark bar has Today, Orders, Print, Shop and More. Laptop: the same menu in full, at the left.
- The first screen has four numbers. The one to start with is orange.
- An order shows its way as a row of small posters that fill up.
- A page has one orange button, and it is always the next step. Rare and undoing steps are plain and lower down.

## Movement

The wall in the spotlight, the round room, the four facts, the builder and the photos until someone touches them, and the footer name move
by themselves.
All of it stands still with reduced motion, and the first two have a stop button. Everything else moves only as
an answer.

## Photos

From Unsplash, free for a shop to use. Sources are in `assets/rooms/README.md`. No people, no brand
marks, and a free wall that can be measured. Photos of ordinary days are in `assets/photos/README.md`, with
nobody to recognise.

## Never

Tape, stickers, cartoons, pink, a phone beside an A3, A4 or A6 poster, a crossed-out price that we never
charge (only `pricedSingly()` is real), "most popular" badges, emoji as icons, fake reviews, countdowns, popups.
