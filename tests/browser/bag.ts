import type { Page } from '@playwright/test';

/** Pit Lane with Mayil on the left, as the site keeps it on the phone. */
export const savedWall = {
  id: 'one',
  kind: 'wall',
  wall: 'pit-lane',
  gap: 4000,
  designs: ['mayil', 'lights-out', 'slipstream'],
};

/** Puts walls in the bag before the page opens, unless the page has saved a bag of its own. */
export const fillBag = (page: Page, items: object[] = [savedWall]) =>
  page.addInitScript((saved) => {
    if (!localStorage.getItem('pp-bag')) {
      localStorage.setItem('pp-bag', JSON.stringify({ state: { items: saved }, version: 0 }));
    }
  }, items);

/** Puts a finished order in this tab. */
export const saveOrder = (page: Page, whatsappUrl: string | null = null) =>
  page.addInitScript((url) => {
    const order = { reference: 'PP-7K2M9Q', message: 'Hi Pro Posters! I’d like Pit Lane.', whatsappUrl: url };
    sessionStorage.setItem('pp-last-order', JSON.stringify({ state: { order }, version: 0 }));
  }, whatsappUrl);
