import { describe, expect, it } from 'vitest';
import { demoPins } from '~/data/demo/shop';
import { checkDeliveryPin } from '~/domain/delivery';

const check = (pin: string) => checkDeliveryPin(pin, async (value) => demoPins[value] ?? null);

describe('delivery PIN codes', () => {
  it('accepts Tamil Nadu, with or without a space', async () => {
    expect(await check('600001')).toEqual({ ok: true, pin: '600001' });
    expect(await check(' 600 001 ')).toEqual({ ok: true, pin: '600001' });
  });

  it('tells Puducherry from Tamil Nadu when the first digits match', async () => {
    expect((await check('605602')).ok).toBe(true);
    expect(await check('605001')).toMatchObject({ ok: false, reason: 'outside' });
  });

  it('explains a wrong, unknown or outside PIN', async () => {
    expect(await check('6000')).toMatchObject({ reason: 'format' });
    expect(await check('012345')).toMatchObject({ reason: 'format' });
    expect(await check('699999')).toMatchObject({ reason: 'unknown' });
    expect(await check('560001')).toMatchObject({ reason: 'outside' });
  });
});
