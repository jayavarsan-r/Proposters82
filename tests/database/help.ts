import { randomUUID } from 'node:crypto';
import { demoCollections, demoDesigns } from '~/data/demo/catalogue';
import { demoRules, demoWalls } from '~/data/demo/shop';
import { liveShopData } from '~/data/live';
import { FILL } from '~/domain/crop';
import { rupees } from '~/domain/money';
import { finishCheckout, startCheckout } from '~/orders/checkout.server';
import type { CheckoutRequest, CheckoutResult } from '~/orders/order';
import { connectSupabase } from '~/supabase/client.server';
import { openDatabase, type Claims } from '../stand-in/database';
import { KEYS, startStandIn } from '../stand-in/server';

export const catalogue = { collections: demoCollections, products: demoDesigns, walls: demoWalls, rules: demoRules };

/** A database with all our migrations, the stand-in for Supabase in front of it, and the shop's own client. */
export async function openShop() {
  const database = await openDatabase();
  const standIn = await startStandIn(database);
  const supabase = connectSupabase({ SUPABASE_URL: standIn.url, SUPABASE_PUBLISHABLE_KEY: KEYS.publishable, SUPABASE_SECRET_KEY: KEYS.secret });
  const rows = async <Row = Record<string, unknown>>(sql: string, params: unknown[] = []) => (await database.db.query<Row>(sql, params)).rows;
  const parts = () => ({ supabase, shop: liveShopData(supabase, Infinity), isHuman: async (token: string) => token === 'human' });
  const start = (order: unknown) => startCheckout(order, parts());
  const finish = (checkout: string) => finishCheckout({ checkout }, parts());

  return {
    database, standIn, supabase, rows, start, finish,
    /** Someone with a login. The first one is an owner with an authenticator app. */
    async addLogin(email: string, invited: boolean): Promise<Claims> {
      const [user] = await rows<{ id: string }>('insert into auth.users (email) values ($1) returning id', [email]);
      if (invited) await supabase.asServer('add_owner', { p_email: email });
      return { sub: user!.id, aal: 'aal2' };
    },
    /** Orders, sends every photo it asks for, and gives back the reference. */
    async order(order: CheckoutRequest): Promise<string> {
      const answer = await start(order);
      if (answer.status !== 'upload') return referenceOf(answer);
      for (const { photo, url } of answer.uploads) {
        const { width, height, bytes } = order.photos.find((one) => one.photo === photo)!;
        await send(url, jpeg(width, height, bytes));
      }
      return referenceOf(await finish(order.checkout));
    },
  };
}
export type Shop = Awaited<ReturnType<typeof openShop>>;

/** The smallest file that says "I am a JPEG of this size", filled up to `bytes`. */
export function jpeg(width: number, height: number, bytes = 400): Uint8Array<ArrayBuffer> {
  const head = [0xff, 0xd8, 0xff, 0xe0, 0, 4, 0, 0, 0xff, 0xc0, 0, 17, 8, height >> 8, height & 255, width >> 8, width & 255];
  const file = new Uint8Array(bytes);
  file.set(head);
  return file;
}
export const send = (url: string, file: Uint8Array<ArrayBuffer>, type = 'image/jpeg') => fetch(url, { method: 'PUT', body: file, headers: { 'Content-Type': type } });

export const pitLane = { id: 'a', kind: 'wall' as const, wall: 'pit-lane', gap: 4000 as const, designs: ['dhanush', 'smoke', 'kratos'] };
export const photo = (id: string, width = 600, height = 800, bytes = 400) => ({ photo: id, bytes, width, height });
export const card = (id: string, caption = '') => ({ photo: id, crop: FILL, caption, copies: 1 as const });
export const withFour = [pitLane, { id: 'b', kind: 'addOn' as const, cards: ['p1', 'p2', 'p3', 'p4'].map((id) => card(id, `For ${id}`)) }];
export const FOUR = ['p1', 'p2', 'p3', 'p4'].map((id) => photo(id));
export const request = (changes: Partial<CheckoutRequest> = {}): CheckoutRequest => ({
  checkout: randomUUID(), replaces: null, items: [pitLane], cuts: [], photos: [], photosLater: false,
  handover: 'delivery', firstName: 'Kavya', address: '12 Sample Street, George Town', town: 'Chennai', pin: '600001', mayPrint: true, shownTotal: rupees(298), robotToken: 'human', ...changes,
});
export const uploadsOf = (result: CheckoutResult) => {
  if (result.status !== 'upload') throw new Error(JSON.stringify(result));
  return result.uploads;
};
export function referenceOf(result: CheckoutResult): string {
  if (result.status !== 'ready') throw new Error(JSON.stringify(result));
  return result.order.reference;
}
