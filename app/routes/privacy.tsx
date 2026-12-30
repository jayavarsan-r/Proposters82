import styles from '~/components/help-page.module.css';
import { HelpPage, HelpPart, OwnText } from '~/components/help-page';
import { CardPrint } from '~/components/photo-print';
import { describePhotoTimes } from '~/domain/pricing';
import { findSiteUrl, pageMeta } from '~/lib/page-meta';
import { SAMPLE_PHOTOS, samplePicture } from '~/lib/photos';
import type { Route } from './+types/privacy';

export { helpLoader as loader } from '~/data/help.server';

export const meta: Route.MetaFunction = ({ matches }) =>
  pageMeta({ title: 'Privacy', description: 'What we save about you and your photos, when we delete it, and what we count.', siteUrl: findSiteUrl(matches) });

/** Describes what the shop really does. Whoever changes that changes this page too. */
export default function Privacy({ loaderData: { policies, photoTimes } }: Route.ComponentProps) {
  const print = <CardPrint picture={samplePicture(SAMPLE_PHOTOS[7]!.small)} />;
  return (
    <HelpPage
      title="Your photos stay yours"
      lead="What we save about you, what for, and when we delete it."
      picture={
        <div className={styles.fade}>
          <span>{print}</span>
          <span>{print}</span>
          <span className={styles.empty}><span><strong>{photoTimes.closedDays}</strong> days</span></span>
        </div>
      }
    >
      <HelpPart title="Your photos">
        <ul>
          <li>Until you order, they stay in this browser on your phone.</li>
          <li>With your order we get only the photos in your bag. Where and when you took them is taken out first.</li>
          <li>Only the shop can open them.</li>
          <li>{describePhotoTimes(photoTimes)}</li>
        </ul>
      </HelpPart>
      <HelpPart title="Your order">
        <ul>
          <li>We save your first name, what you ordered, and the words you added to it. When we deliver, also your address and PIN code.</li>
          <li>We need this to print and send your order, and for our accounts. It stays in our records, except your address.</li>
          <li>
            We delete your address {photoTimes.closedDays} days after delivery, or after {photoTimes.unconfirmedDays} days if you do not
            confirm. It is never in the WhatsApp message that we write for you.
          </li>
          <li>Once a week we keep a safety copy of all orders, without photos. We keep the last four, so your address can stay in them for four weeks more.</li>
        </ul>
      </HelpPart>
      <HelpPart title="On your phone">
        <p>Your bag, your saved walls and your photos are kept in this browser. Clearing its data deletes them. We set no cookies for customers.</p>
      </HelpPart>
      <HelpPart title="What we count">
        <p>
          How often a wall is opened, changed and put in a bag, how many orders are saved, and how often WhatsApp is
          opened from an order. We keep the numbers, not who it was. There is no advertising here, and nobody follows you.
        </p>
      </HelpPart>
      <HelpPart title="Who works for us">
        <ul>
          <li>Supabase stores the orders and the photos.</li>
          <li>Cloudflare checks on the bag page that a person is ordering, and not a program.</li>
          <li>Our web host sends you these pages and sees your internet address, as with every website.</li>
          <li>To stop misuse, we count tries to order under a scrambled form of that address. It changes every day.</li>
          <li>Our chat runs on WhatsApp, under WhatsApp’s own rules.</li>
        </ul>
      </HelpPart>
      <OwnText text={policies.privacy} title="Ask about your data" />
    </HelpPage>
  );
}
