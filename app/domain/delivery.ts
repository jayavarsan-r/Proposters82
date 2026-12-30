/** Looks a PIN code up in a stored list. Answers null when the list does not have it. */
export type FindPinState = (pin: string) => Promise<string | null>;

export type PinCheck =
  | { ok: true; pin: string }
  | { ok: false; reason: 'format' | 'unknown' | 'outside'; message: string };

export const DELIVERY_STATE = 'Tamil Nadu';

/**
 * The state always comes from the list. First digits are not enough: 605602 is Villupuram in
 * Tamil Nadu, while 605001 is Puducherry.
 */
export async function checkDeliveryPin(input: string, findState: FindPinState): Promise<PinCheck> {
  const pin = input.replace(/\s/g, '');
  if (!/^[1-9]\d{5}$/.test(pin)) {
    return { ok: false, reason: 'format', message: 'A PIN code has 6 digits. Check it and try again.' };
  }
  const state = await findState(pin);
  if (state === null) {
    return {
      ok: false,
      reason: 'unknown',
      message: `We could not find PIN code ${pin}. Check it, or choose stall pickup.`,
    };
  }
  if (state !== DELIVERY_STATE) {
    return {
      ok: false,
      reason: 'outside',
      message: `We deliver only in Tamil Nadu for now, and ${pin} is in ${state}. You can still choose stall pickup.`,
    };
  }
  return { ok: true, pin };
}
