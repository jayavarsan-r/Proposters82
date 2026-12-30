import type { PolicyName } from '~/domain/policies';

/**
 * Something to start from. The demo shows them. In the live shop they are only offered in Settings, because each
 * one is a promise to customers, and the owner makes it. A gap (___) is for what only the owner knows.
 */
export const STARTING_TEXTS: Record<PolicyName, string> = {
  shipping: `# How long it takes
We print after you confirm the order and pay. It leaves us within ___ working days.
The courier needs about ___ days more. We send you the tracking number on WhatsApp.

# If it is late
Tell us. You can wait, or cancel and get all your money back.`,
  returns: `# Something is wrong with your order
- It came damaged, it is badly printed, or it is not what you ordered: send us a photo on WhatsApp within ___ days of delivery.
- You choose: we print it again for free, or you get your money back.
- You do not pay for sending anything back.

# You changed your mind
- Before we start printing, you can cancel and get all your money back.
- After that we cannot take a print back, because it was made for you.

# When the money comes
We send refunds by UPI within ___ days.`,
  privacy: `You can ask us what we have saved about you, and ask us to correct it or delete it. Write to us on WhatsApp.`,
  seller: `___
___
Email: ___`,
  grievance: `___
Phone or email: ___
We answer a complaint within 48 hours and settle it within one month.`,
};
