import { shopData } from './index.server';

/** What the four help pages say. They are made in advance, so they stay up when the database does not. */
export async function helpLoader() {
  const [policies, rules, stall, whatsapp] = await Promise.all([shopData.policies(), shopData.rules(), shopData.stall(), shopData.whatsappNumber()]);
  return { policies, delivery: rules.delivery, photoTimes: rules.photoTimes, stall, whatsapp };
}
