import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { parseEnv } from '~/config/env';
import { demoShopData } from '~/data/demo';
import { visibleCollections } from '~/domain/catalogue';
import { slotSizes } from '~/domain/walls';

describe('demo data', () => {
  it('has 12 designs, each with its own SKU and lettering drawn as shapes', async () => {
    const products = await demoShopData.products();
    expect(products).toHaveLength(12);
    expect(new Set(products.map(({ sku }) => sku)).size).toBe(12);
    for (const { slug } of products) {
      expect(readFileSync(`assets/demo-posters/${slug}.svg`, 'utf8')).not.toContain('<text');
    }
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
    SUPABASE_PUBLISHABLE_KEY: 'a',
    SUPABASE_SECRET_KEY: 'b',
    TURNSTILE_SITE_KEY: 'c',
    TURNSTILE_SECRET_KEY: 'd',
    CRON_SECRET: 'e',
  };

  it('accepts demo mode with only a site address', () => {
    expect(parseEnv({ APP_MODE: 'demo', SITE_URL: 'http://localhost:5173/' })).toEqual({
      APP_MODE: 'demo',
      SITE_URL: 'http://localhost:5173',
    });
  });

  it('never picks a mode by itself', () => {
    expect(() => parseEnv({ SITE_URL: 'https://example.com' })).toThrow('APP_MODE');
  });

  it.each(Object.keys(live).filter((name) => name !== 'APP_MODE'))(
    'stops live mode when %s is missing or empty',
    (name) => {
      expect(() => parseEnv({ ...live, [name]: undefined })).toThrow(name);
      expect(() => parseEnv({ ...live, [name]: '' })).toThrow(name);
    },
  );

  it('never prints the value of a setting', () => {
    expect(() => parseEnv({ ...live, SITE_URL: 'my-secret' })).toThrow(
      expect.objectContaining({ message: expect.not.stringContaining('my-secret') }),
    );
  });
});
