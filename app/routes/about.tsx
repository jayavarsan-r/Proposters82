import { Link } from 'react-router';
import { HelpPart, OwnText } from '~/components/help-page';
import helpStyles from '~/components/help-page.module.css';
import { PosterFan } from '~/components/poster-fan';
import { shopData } from '~/data/index.server';
import { toolPosters } from '~/data/tool-posters';
import { isListed } from '~/domain/catalogue';
import { formatRupees } from '~/domain/money';
import { LEAST_PPI } from '~/domain/crop';
import { BLANK } from '~/domain/policies';
import styles from '~/guides/guides.module.css';
import { findSiteUrl, pageMeta } from '~/lib/page-meta';
import type { Route } from './+types/about';

export async function loader() {
  const [products, rules, policies, stall, whatsapp] = await Promise.all([shopData.products(), shopData.rules(), shopData.policies(), shopData.stall(), shopData.whatsappNumber()]);
  return { posters: toolPosters(products).slice(0, 5), total: products.filter(isListed).length, rules, seller: policies.seller?.includes(BLANK) ? undefined : policies.seller, stall, hasChat: whatsapp !== null };
}

export const meta: Route.MetaFunction = ({ matches }) =>
  pageMeta({
    title: 'About us',
    description: 'Pro Posters is a small print shop in Tamil Nadu. What we print, how an order works, and who answers you on WhatsApp.',
    siteUrl: findSiteUrl(matches),
    trail: [{ name: 'About us', to: '/about' }],
  });

/** Only what is true of the shop today. The story of the people in it is the owner's to write. */
export default function About({ loaderData: { posters, total, rules, seller, stall, hasChat } }: Route.ComponentProps) {
  const facts = [
    [total.toLocaleString('en-IN'), 'posters to choose from'],
    [formatRupees(rules.poster.a6), 'for the smallest one'],
    ['0', 'logins needed to order'],
    [formatRupees(rules.delivery.freeFrom), 'and delivery is free'],
  ] as const;
  return (
    <main>
      <header className={`panel ${styles.top}`}>
        <div className={styles.words}>
          <h1>A small print shop with a lot of walls to fill.</h1>
          <p>We print posters in Tamil Nadu: film stars, cricket, anime, racing cars, and your own photos. You order on this site, and a person answers you on WhatsApp.</p>
        </div>
        <div className={styles.fan}><PosterFan products={posters} eager /></div>
      </header>
      <div className={styles.page}>
        <dl className={helpStyles.prices}>
          {facts.map(([big, about]) => <div key={about}><dt>{about}</dt><dd>{big}</dd></div>)}
        </dl>
        <HelpPart title="What we do">
          <ul>
            <li><Link to="/shop">Single posters</Link> in A3, A4 and A6.</li>
            <li><Link to="/splits">Split posters</Link>: one big picture on several sheets.</li>
            <li><Link to="/packs">Combo packs</Link> and <Link to="/sets">wall collections</Link> that already go together.</li>
            <li><Link to="/customize">Your own photos</Link> as posters, photo strips and Polaroid-style prints.</li>
            <li>A <Link to="/wall/empty">wall builder</Link> that shows posters at their real size before you pay for them.</li>
          </ul>
        </HelpPart>
        <HelpPart title="How we work">
          <ul>
            <li>You send your order on WhatsApp. We read it, confirm the amount, and only then you pay by UPI.</li>
            <li>We print after you order. If a photo has fewer than {LEAST_PPI} dots per inch for the size you picked, the site tells you before you buy.</li>
            <li>Every size on this site is the real size of the paper, to the millimetre.</li>
            <li>A crossed-out price is what the same posters cost one by one today. We do not invent discounts.</li>
          </ul>
        </HelpPart>
        <HelpPart title="Your photos">
          <p>They stay on your phone until you order. After that only the shop can open them, and we delete them. <Link to="/privacy">When we delete what</Link></p>
        </HelpPart>
        {seller && <OwnText text={seller} title="Who we are" />}
        <HelpPart title="Where we are">
          <p>{stall.address ?? 'In Tamil Nadu. We will add the address of our stall before we open.'}</p>
          {stall.hours && <p>{stall.hours}</p>}
          <p>We deliver in Tamil Nadu only, for now. <Link to="/shipping">Delivery and pickup</Link></p>
        </HelpPart>
        <p className={helpStyles.ask}>
          <span>{hasChat ? 'Talk to a person.' : 'Do you want to know more?'}</span>
          <Link to="/contact" className="button">Contact us</Link>
        </p>
      </div>
    </main>
  );
}
