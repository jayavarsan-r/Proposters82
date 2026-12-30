import { describe, expect, it } from 'vitest';
import { parseEnv } from '~/config/env';
import { demoShopData } from '~/data/demo';
import { visibleCollections } from '~/domain/catalogue';
import { slotSizes } from '~/domain/walls';

describe('demo data', () => {
  it('has every design once, with its own address and code', async () => {
    const products = await demoShopData.products();
    expect(products.length).toBeGreaterThan(100);
    expect(new Set(products.map(({ slug }) => slug)).size).toBe(products.length);
    expect(new Set(products.map(({ sku }) => sku)).size).toBe(products.length);
    for (const { slug } of products) expect(slug).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
  });

  it('fills every wall slot with a design that comes in that size', async () => {
    const products = await demoShopData.products();
    for (const wall of await demoShopData.walls()) {
      const sizes = slotSizes(wall);
      expect(wall.defaultDesigns).toHaveLength(sizes.length);
      wall.defaultDesigns.forEach((slug, slot) => {
        expect(products.find((product) => product.slug === slug)?.sizes).toContain(sizes[slot]);
      });
    }
  });

  it('puts every design in collections that exist', async () => {
    const known = (await demoShopData.collections()).map(({ slug }) => slug);
    for (const { collections } of await demoShopData.products()) {
      expect(collections.length).toBeGreaterThan(0);
      for (const slug of collections) expect(known).toContain(slug);
    }
  });

  it('hides a collection with no designs', async () => {
    const collections = await demoShopData.collections();
    const products = await demoShopData.products();
    const empty = { slug: 'empty', name: 'Empty' };
    expect(visibleCollections([...collections, empty], products)).toEqual(collections);
  });
});

describe('settings', () => {
  const live = {
    APP_MODE: 'live',
    SITE_URL: 'https://example.com/',
    SUPABASE_URL: 'https://example.supabase.co',
    SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_a',
    SUPABASE_SECRET_KEY: 'sb_secret_b',
    TURNSTILE_SITE_KEY: 'c',
    TURNSTILE_SECRET_KEY: 'd',
    CRON_SECRET: 'e'.repeat(16),
  };

  it('accepts demo mode with only a site address', () => {
    expect(parseEnv({ APP_MODE: 'demo', SITE_URL: 'http://localhost:5173/' })).toEqual({
      APP_MODE: 'demo',
      SITE_URL: 'http://localhost:5173',
    });
  });

  it('takes the address of Supabase in both forms that it shows', () => {
    for (const end of ['', '/', '/rest/v1/']) {
      expect(parseEnv({ ...live, SUPABASE_URL: `https://example.supabase.co${end}` })).toMatchObject({ SUPABASE_URL: 'https://example.supabase.co' });
    }
  });

  it('never picks a mode by itself', () => {
    expect(() => parseEnv({ SITE_URL: 'https://example.com' })).toThrow('APP_MODE');
  });

  it('names every missing setting at once', () => {
    expect(() => parseEnv({})).toThrow('APP_MODE, SITE_URL');
  });

  it.each(Object.keys(live).filter((name) => name !== 'APP_MODE'))(
    'stops live mode when %s is missing or empty',
    (name) => {
      expect(() => parseEnv({ ...live, [name]: undefined })).toThrow(name);
      expect(() => parseEnv({ ...live, [name]: '' })).toThrow(name);
    },
  );

  it('accepts live mode with everything set, and notices swapped keys', () => {
    expect(parseEnv(live)).toMatchObject({ APP_MODE: 'live', SITE_URL: 'https://example.com' });
    const swapped = { ...live, SUPABASE_PUBLISHABLE_KEY: live.SUPABASE_SECRET_KEY, SUPABASE_SECRET_KEY: live.SUPABASE_PUBLISHABLE_KEY };
    expect(() => parseEnv(swapped)).toThrow('SUPABASE_PUBLISHABLE_KEY, SUPABASE_SECRET_KEY');
  });

  it('never prints the value of a setting', () => {
    expect(() => parseEnv({ ...live, SITE_URL: 'my-secret' })).toThrow(
      expect.objectContaining({ message: expect.not.stringContaining('my-secret') }),
    );
  });
});
