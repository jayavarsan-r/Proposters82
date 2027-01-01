import { Link } from 'react-router';
import { HelpPart } from '~/components/help-page';
import helpStyles from '~/components/help-page.module.css';
import { PosterFan } from '~/components/poster-fan';
import { shopData } from '~/data/index.server';
import { toolPosters } from '~/data/tool-posters';
import { isListed } from '~/domain/catalogue';
import { formatRupees } from '~/domain/money';
import { LEAST_PPI } from '~/domain/crop';
import styles from '~/guides/guides.module.css';
import { findSiteUrl, pageMeta } from '~/lib/page-meta';
import { FINISH, INSTAGRAM, PAPER } from '~/lib/shop-words';
import type { Route } from './+types/about';

export async function loader() {
  const [products, rules, stall, whatsapp] = await Promise.all([shopData.products(), shopData.rules(), shopData.stall(), shopData.whatsappNumber()]);
  return { posters: toolPosters(products).slice(0, 5), total: products.filter(isListed).length, rules, stall, hasChat: whatsapp !== null };
}

export const meta: Route.MetaFunction = ({ matches }) =>
  pageMeta({
    title: 'About us',
    description: 'Two brothers run Pro Posters, a small print shop in Tamil Nadu. How it began, what we print, and how an order works.',
    siteUrl: findSiteUrl(matches),
    trail: [{ name: 'About us', to: '/about' }],
  });

/** The story is in the owner's own words. The rest is only what is true of the shop today. */
export default function About({ loaderData: { posters, total, rules, stall, hasChat } }: Route.ComponentProps) {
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
          <h1>Two brothers. <br />One idea. <br />Endless walls.</h1>
          <p>We print posters in Tamil Nadu: film stars, cricket, anime, racing cars, and your own photos. You order on this site, and a person answers you on WhatsApp.</p>
        </div>
        <div className={styles.fan}><PosterFan products={posters} eager /></div>
      </header>
      <div className={styles.page}>
        <dl className={helpStyles.prices}>
          {facts.map(([big, about]) => <div key={about}><dt>{about}</dt><dd>{big}</dd></div>)}
        </dl>
        <HelpPart title="Who we are">
          <p>Hey, I’m Jayavarshan, a motorsport enthusiast who loves everything from racing and cars to art and creative designs.</p>
          <p>My brother and I started Pro Posters with a simple idea: why should decorating your room with the things you love be expensive?</p>
          <p>What started as a small offline poster stall has grown into a mission to make high-quality posters affordable and accessible to everyone.</p>
          <p>Whether you’re obsessed with Formula 1, cinema, anime, football, superheroes or simply want to turn your favourite memories into wall art, we’ve got something for you.</p>
          <p>We believe your walls should reflect who you are, what you love and what inspires you.</p>
          <p><strong>Premium prints. Affordable prices. Your personality on your walls.</strong></p>
          <p><a href={INSTAGRAM.url}>{INSTAGRAM.name} on Instagram</a></p>
        </HelpPart>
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
            <li>{PAPER}. {FINISH}.</li>
            <li>We print after you order. If a photo has fewer than {LEAST_PPI} dots per inch for the size you picked, the site tells you before you buy.</li>
            <li>Every size on this site is the real size of the paper, to the millimetre.</li>
            <li>A crossed-out price is what the same posters cost one by one today. We do not invent discounts.</li>
          </ul>
        </HelpPart>
        <HelpPart title="Your photos">
          <p>They stay on your phone until you order. After that only the shop can open them, and we delete them. <Link to="/privacy">When we delete what</Link></p>
        </HelpPart>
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
