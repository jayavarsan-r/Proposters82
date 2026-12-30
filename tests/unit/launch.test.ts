import { describe, expect, it } from 'vitest';
import { contentPolicy } from '~/config/content-policy';
import { demoShopData } from '~/data/demo';
import { publicPages } from '~/data/public-pages';
import { STARTING_TEXTS } from '~/data/starting-texts';
import { isListed } from '~/domain/catalogue';
import { BLANK, POLICY_NAMES, readText } from '~/domain/policies';
import { settingsFields } from '~/owner/settings';

describe('the texts of the help pages', () => {
  it('are read the way people type them', () => {
    expect(readText('Hello\nthere\n\n\nNew part\n# Late?\nTell us.\n- one\n-  two \nafter\r\n\r\n- three')).toEqual([
      { kind: 'words', text: 'Hello\nthere' },
      { kind: 'words', text: 'New part' },
      { kind: 'title', text: 'Late?' },
      { kind: 'words', text: 'Tell us.' },
      { kind: 'list', items: ['one', 'two'] },
      { kind: 'words', text: 'after' },
      { kind: 'list', items: ['three'] },
    ]);
    expect(readText(' \n\n')).toEqual([]);
    expect(readText('<b>#not a title</b>')).toEqual([{ kind: 'words', text: '<b>#not a title</b>' }]);
  });
  it('are not saved while they have a gap', () => {
    for (const name of POLICY_NAMES) {
      const text = STARTING_TEXTS[name];
      expect(settingsFields[name].safeParse(text).success, name).toBe(!text.includes(BLANK));
      expect(settingsFields[name].parse(text.replaceAll(BLANK, '3')), name).toBeTruthy();
    }
    expect(settingsFields.shipping.safeParse('In ___ days').error?.issues[0]?.message).toBe('“Delivery” still has a gap: ___. Fill it in or take it out.');
    expect(settingsFields.shipping.parse('')).toBe('');
  });
});

describe('what a page may load', () => {
  const rule = (policy: string, name: string) => policy.split('; ').find((one) => one.startsWith(`${name} `));
  it('lets only our own scripts run in the portal', () => {
    const portal = contentPolicy({ store: 'https://a.supabase.co', nonce: 'abc' });
    expect(rule(portal, 'script-src')).toBe(`script-src 'self' 'nonce-abc'`);
    expect(rule(portal, 'frame-ancestors')).toBe(`frame-ancestors 'none'`);
    expect(rule(portal, 'img-src')).toContain('https://a.supabase.co');
    expect(rule(portal, 'form-action')).toBe(`form-action 'self' https://a.supabase.co`);
    expect(rule(contentPolicy({ store: 'https://a.supabase.co' }), 'form-action')).toBe(`form-action 'self'`);
  });
  it('lets the shop send something only to itself and its store', () => {
    expect(rule(contentPolicy({ store: null }), 'connect-src')).toBe(`connect-src 'self' blob:`);
    expect(rule(contentPolicy({ store: 'https://a.supabase.co' }), 'connect-src')).toBe(`connect-src 'self' blob: https://a.supabase.co`);
  });
});

it('search engines get every page once, and none that is private or hidden', async () => {
  const pages = await publicPages(demoShopData);
  expect(new Set(pages).size).toBe(pages.length);
  expect(pages).toEqual(expect.arrayContaining(['/', '/wall/pit-lane', '/collections/vijay', '/returns']));
  expect(pages.filter((path) => /^\/(cart|order-sent|admin|api)/.test(path))).toEqual([]);
  expect(pages.filter((path) => path.startsWith('/product/'))).toHaveLength((await demoShopData.products()).filter(isListed).length);
  for (const path of pages) expect(path).toMatch(/^\/[a-z0-9/-]*$/);
});
