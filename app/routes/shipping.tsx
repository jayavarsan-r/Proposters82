import styles from '~/components/help-page.module.css';
import { HelpPage, HelpPart, OwnText } from '~/components/help-page';
import { ParcelRoad } from '~/components/parcel-road';
import { formatRupees } from '~/domain/money';
import { findSiteUrl, pageMeta } from '~/lib/page-meta';
import type { Route } from './+types/shipping';

export { helpLoader as loader } from '~/data/help.server';

export const meta: Route.MetaFunction = ({ matches }) =>
  pageMeta({ title: 'Delivery and pickup', description: 'What delivery in Tamil Nadu costs, from when it is free, and how to pick up an order.', siteUrl: findSiteUrl(matches) });

export default function Shipping({ loaderData: { policies, delivery, stall } }: Route.ComponentProps) {
  const prices = [
    [formatRupees(delivery.charge), 'to your door'],
    [formatRupees(delivery.freeFrom), 'and delivery is free'],
    [formatRupees(delivery.minimumOrder), 'is the smallest order we deliver'],
    ['₹0', 'when you pick it up, for any order'],
  ] as const;
  return (
    <HelpPage title="Delivery in Tamil Nadu" lead="We send your prints to your door, or you pick them up at our stall." picture={<ParcelRoad className={styles.road} />}>
      <dl className={styles.prices}>
        {prices.map(([price, about]) => <div key={about}><dt>{about}</dt><dd>{price}</dd></div>)}
      </dl>
      <HelpPart title="Where we deliver">
        <p>Only in Tamil Nadu for now. Your bag checks the PIN code before you order.</p>
      </HelpPart>
      <OwnText text={policies.shipping} title="How long it takes" />
      <HelpPart title="Pick it up">
        <p>{stall.address ?? 'We will add the address of our stall before we open.'}</p>
        {stall.hours && <p>{stall.hours}</p>}
        <p>We write to you on WhatsApp when your order is ready.</p>
      </HelpPart>
    </HelpPage>
  );
}
