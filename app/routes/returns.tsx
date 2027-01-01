import styles from '~/components/help-page.module.css';
import { HelpPage, HelpPart, OwnText } from '~/components/help-page';
import { NextIcon } from '~/components/icons';
import { CardPrint } from '~/components/photo-print';
import { findSiteUrl, pageMeta } from '~/lib/page-meta';
import { SAMPLE_PHOTOS, samplePicture } from '~/lib/photos';
import type { Route } from './+types/returns';

export { helpLoader as loader } from '~/data/help.server';

export const meta: Route.MetaFunction = ({ matches }) =>
  pageMeta({ title: 'Returns and refunds', description: 'What happens when a print is damaged or wrong, how to cancel an order, and when a refund arrives.', siteUrl: findSiteUrl(matches) });

export default function Returns({ loaderData: { policies, photoTimes } }: Route.ComponentProps) {
  const print = <CardPrint picture={samplePicture(SAMPLE_PHOTOS[1]!.small)} />;
  return (
    <HelpPage
      title="Damaged, wrong or late"
      lead="Write to us on WhatsApp with your order’s reference, and a photo of what is wrong."
      picture={<div className={styles.swap}><span>{print}</span><NextIcon /><span>{print}</span></div>}
    >
      <OwnText text={policies.returns} title="Returns and refunds" />
      <HelpPart title="Prints of your own photos">
        <p>They are made only for you, so they cannot be returned or exchanged.</p>
        <p>
          We delete your photos {photoTimes.closedDays} days after delivery. Tell us before that when something is wrong,
          so that we can print them again.
        </p>
      </HelpPart>
      <HelpPart title="When you pay">
        <p>After we confirm your order on WhatsApp, by UPI. You pay nothing on this website, and we print nothing before you have paid.</p>
      </HelpPart>
    </HelpPage>
  );
}
