import type { Page } from '@playwright/test';

/** Pit Lane with Kratos on the left, as the site keeps it on the phone. */
export const savedWall = {
  id: 'one',
  kind: 'wall',
  wall: 'pit-lane',
  gap: 4000,
  designs: ['kratos', 'porsche-racing', 'cr7'],
};

/** One single print in each size. */
export const savedPosters = [
  { id: 'a', kind: 'poster', design: 'smoke', size: 'a3', quantity: 1 },
  { id: 'b', kind: 'poster', design: 'dhanush', size: 'a4', quantity: 2 },
  { id: 'c', kind: 'poster', design: 'straw-hat', size: 'a6', quantity: 4 },
];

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
    const order = { saved: false, reference: 'PP-7K2M9Q', message: 'Hi Pro Posters! I’d like Pit Lane.', whatsappUrl: url };
    const last = { order, checkout: '00000000-0000-4000-8000-000000000001', items: [] };
    sessionStorage.setItem('pp-last-order', JSON.stringify({ state: { last }, version: 0 }));
  }, whatsappUrl);

/** The bag button in the header. On a phone the bar at the bottom has one too. */
export const bagLink = (page: Page, count: number) =>
  page.getByRole('banner').getByRole('link', { name: `Bag ${count}` });
