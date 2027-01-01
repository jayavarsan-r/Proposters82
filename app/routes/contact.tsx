import styles from '~/components/help-page.module.css';
import { HelpPage, HelpPart, OwnText } from '~/components/help-page';
import { whatsappLink } from '~/domain/order-message';
import { findSiteUrl, pageMeta } from '~/lib/page-meta';
import { INSTAGRAM } from '~/lib/shop-words';
import type { Route } from './+types/contact';

export { helpLoader as loader } from '~/data/help.server';

export const meta: Route.MetaFunction = ({ matches }) =>
  pageMeta({ title: 'Contact', description: 'Write to us on WhatsApp or visit our stall. Also who sells here, and who answers complaints.', siteUrl: findSiteUrl(matches) });

export default function Contact({ loaderData: { policies, stall, whatsapp } }: Route.ComponentProps) {
  return (
    <HelpPage
      title="Talk to us"
      lead={whatsapp ? 'We answer on WhatsApp. If it is about an order, add its reference. It starts with PP-.' : 'We will add our WhatsApp number before we open.'}
      picture={
        <div className={styles.chat}>
          <span className={styles.mine}>Hi! Is my order ready?</span>
          <span className={styles.theirs}>What is its reference?</span>
          <span className={styles.mine}>PP-7K2M9Q</span>
        </div>
      }
      action={whatsapp ? <a href={whatsappLink(whatsapp, 'Hi Pro Posters! I have a question: ')} className="button">Open WhatsApp</a> : <></>}
    >
      <HelpPart title="Our stall">
        <p>{stall.address ?? 'We will add the address before we open.'}</p>
        {stall.hours && <p>{stall.hours}</p>}
      </HelpPart>
      <HelpPart title="Instagram">
        <p><a href={INSTAGRAM.url}>{INSTAGRAM.name}</a></p>
      </HelpPart>
      <OwnText text={policies.seller} title="Who sells here" />
      <OwnText text={policies.grievance} title="Complaints" />
    </HelpPage>
  );
}
