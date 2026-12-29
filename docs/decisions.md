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
