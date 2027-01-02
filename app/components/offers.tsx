import { formatRupees, type Paise } from '~/domain/money';
import type { BagQuote, OfferStep, ShopRules } from '~/domain/pricing';
import { joinWords } from '~/lib/page-words';
import { CheckIcon, GiftIcon } from './icons';
import { OfferArt, type Art } from './offer-art';
import styles from './offers.module.css';

type Rules = Pick<ShopRules, 'offers' | 'delivery'>;

const number = (count: number, one: string) => `${count} ${one}${count === 1 ? '' : 's'}`;

const nameOf = (offer: OfferStep['offer'], { offers }: Rules): string =>
  ({
    delivery: 'Free delivery',
    cards: number(offers.cards.count, 'surprise Polaroid-style print'),
    posters: number(offers.posters.count, 'mystery A4 poster'),
    photos: '4 prints of your own photos',
  })[offer];

/** As part of a sentence, with the word free in it. */
const freeName = (offer: OfferStep['offer'], { offers }: Rules): string =>
  ({ delivery: 'free delivery', cards: `${offers.cards.count} free surprise prints`, posters: `${offers.posters.count} free mystery posters`, photos: '4 free prints of your photos' })[offer];

/** "Add ₹100 more for free delivery and 5 free surprise prints." Null when everything is reached. */
function nextStep(steps: readonly OfferStep[], rules: Rules): string | null {
  const open = steps.filter(({ addMore }) => addMore > 0);
  const addMore = Math.min(...open.map((step) => step.addMore));
  return open.length === 0 ? null : `Add ${formatRupees(addMore)} more for ${joinWords(open.filter((step) => step.addMore === addMore).map(({ offer }) => freeName(offer, rules)))}.`;
}

/** What the bag has earned, and how far the next gift is. */
export function OfferSteps({ quote, rules }: { quote: BagQuote; rules: Rules }) {
  const { steps, blockers, free } = quote;
  if (steps.length === 0) return null;
  const next = nextStep(steps, rules);
  const ahead = steps.find(({ addMore }) => addMore > 0);
  return (
    <section className={styles.steps} aria-labelledby="offers-title">
      <h2 id="offers-title">Free with your order</h2>
      {ahead && <div className={styles.bar} aria-hidden="true"><span style={{ width: `${((ahead.from - ahead.addMore) / ahead.from) * 100}%` }} /></div>}
      {/* While something is missing to order at all, that is said instead. Two different amounts would confuse */}
      {blockers.length === 0 && <p role="status">{next ?? 'You have earned all of them.'}</p>}
      <ul>
        {steps.map(({ offer, from, addMore }) => (
          <li key={offer} data-done={addMore === 0 || undefined}>
            {addMore === 0 ? <CheckIcon /> : <GiftIcon />}
            {/* Only the customer can choose these */}
            <span>{nameOf(offer, rules)}{offer === 'photos' && addMore === 0 && free.photos === 0 && '. Add them below'}</span>
            {addMore === 0 ? <span className="visually-hidden">: yours</span> : <span>from {formatRupees(from)}</span>}
          </li>
        ))}
      </ul>
    </section>
  );
}

/** What one thing brings with it when it is ordered alone. */
export function FreeWith({ quote: { steps, blockers }, rules }: { quote: BagQuote; rules: Rules }) {
  const earned = steps.filter(({ addMore }) => addMore === 0);
  const next = blockers.length === 0 ? nextStep(steps, rules) : null;
  if (earned.length === 0 && !next) return null;
  return (
    <div className={styles.free}>
      {earned.length > 0 && (
        <ul aria-label="Free with it">
          {earned.map(({ offer }) => <li key={offer}><GiftIcon />{nameOf(offer, rules)}{offer !== 'delivery' && ', free'}</li>)}
        </ul>
      )}
      {next && <p>{next}</p>}
    </div>
  );
}

/** Only what one thing earns when it is ordered alone. For the dark panel at the top of the home page. */
export function EarnedWith({ quote: { steps }, rules }: { quote: BagQuote; rules: Rules }) {
  const earned = steps.filter(({ addMore }) => addMore === 0);
  if (earned.length === 0) return null;
  return (
    <ul aria-label="Free with it" className={styles.earned}>
      {earned.map(({ offer }) => <li key={offer}><CheckIcon />{nameOf(offer, rules)}{offer !== 'delivery' && ', free'}</li>)}
    </ul>
  );
}

/** The same on a card in a list: "Free delivery and 5 surprise prints", or how little is missing. Nothing for a set that we do not deliver alone. */
export function FreeLine({ price, rules, className = '' }: { price: Paise; rules: Rules; className?: string | undefined }) {
  const { cards, posters } = rules.offers;
  const free = [
    ...(price >= rules.delivery.freeFrom ? ['delivery'] : []),
    ...(cards.from !== null && price >= cards.from ? [`${cards.count} surprise prints`] : []),
    ...(posters.from !== null && price >= posters.from ? [`${posters.count} mystery posters`] : []),
  ];
  if (free.length === 0 && price < rules.delivery.minimumOrder) return null;
  return (
    <p className={`${styles.line} ${className}`}>
      <GiftIcon />
      {free.length > 0 ? `Free ${joinWords(free)}` : `Add ${formatRupees(rules.delivery.freeFrom - price)} more for free delivery`}
    </p>
  );
}

/** What a gift costs when it is bought today. Nothing else may be said about its worth. */
const worthOf = (offer: OfferStep['offer'], { delivery, card, poster, offers, cardAddOn }: ShopRules): Paise =>
  ({ delivery: delivery.charge, cards: offers.cards.count * card, posters: offers.posters.count * poster.a4, photos: cardAddOn })[offer];

/**
 * On the page of a set, right under its price: what comes free with it, in pictures, and how little more brings the next
 * gift. `posters` are small pictures, at least 7.
 */
export function SetGifts({ quote: { steps, blockers }, rules, posters }: { quote: BagQuote; rules: ShopRules; posters: readonly string[] }) {
  const first = steps.filter(({ from }) => from === steps[0]?.from);
  const [next] = first;
  if (!next) return null;
  const isEarned = next.addMore === 0;
  const isMine = ({ addMore }: OfferStep) => addMore === 0;
  const shown = isEarned ? steps.filter(isMine) : first;
  const later = steps.filter((step) => !shown.includes(step));
  // While something is missing to order at all, that is said below. Two different amounts would confuse
  const more = ({ from, addMore }: OfferStep) => (blockers.length === 0 ? `Add ${formatRupees(addMore)} more` : `From ${formatRupees(from)}`);
  const worth = shown.reduce((sum, { offer }) => sum + worthOf(offer, rules), 0);
  return (
    <section className={styles.with} aria-labelledby="with-title">
      <h2 id="with-title">{isEarned ? 'Free with this set' : `${more(next)}, and get free`}</h2>
      <p>{isEarned ? `Worth ${formatRupees(worth)}. ${shown.some(({ offer }) => offer === 'photos') ? 'Pick your photos in the bag.' : 'It comes by itself with your order.'}` : `Worth ${formatRupees(worth)}. Put any poster with it.`}</p>
      <ul aria-label={isEarned ? 'Free with it' : 'Free with a little more'} className={styles.gifts} data-earned={isEarned || undefined}>
        {shown.map(({ offer }) => (
          <li key={offer} data-art={offer}>
            <div className={styles.art} aria-hidden="true"><OfferArt art={offer} posters={posters} a6={rules.offers.a6} /></div>
            <strong>{nameOf(offer, rules)}</strong>
          </li>
        ))}
      </ul>
      {later.length > 0 && (
        <ul aria-label="More gifts" className={styles.later}>
          {later.map((step) => <li key={step.offer}><GiftIcon /><span>{freeName(step.offer, rules)}</span><span>{more(step)}</span></li>)}
        </ul>
      )}
    </section>
  );
}

interface OfferText {
  /** As large as a headline, such as "₹349". */
  big: string;
  text: string;
  /** All of it as one line. */
  line: string;
  isGift: boolean;
  /** Which picture goes with it. */
  art: Art;
}

/** Every offer that is on, in words. Gifts that start at the same amount are one. */
export function offerTexts(rules: Rules): OfferText[] {
  const { cards, posters, photos, a6, wallPhoto } = rules.offers;
  const gifts = ([['delivery', rules.delivery.freeFrom], ['cards', cards.from], ['posters', posters.from], ['photos', photos.from]] as const)
    .flatMap(([offer, from]) => (from === null ? [] : [{ offer, from, name: nameOf(offer, rules) }]))
    .toSorted((a, b) => a.from - b.from);
  const texts = [...new Set(gifts.map(({ from }) => from))].map((from, at): OfferText => {
    const here = gifts.filter((gift) => gift.from === from);
    const names = joinWords(here.map(({ name }) => name));
    // A parcel on the road is the plainest picture, so any gift beside it is shown instead
    const art = (here.find(({ offer }) => offer !== 'delivery') ?? here[0]!).offer;
    const [big, text] = [formatRupees(from), at === 0 ? names : `Also ${names.replace(/^F/, 'f')}`];
    return { big, text, line: `From ${big}: ${text}`, isGift: true, art };
  });
  if (a6.free > 0) {
    const text = `A6 posters: take ${a6.of}, pay for ${a6.of - a6.free}. Mix any designs`;
    texts.push({ big: `${a6.of} for ${a6.of - a6.free}`, text, line: text, isGift: false, art: 'a6' });
  }
  if (wallPhoto.off !== null) {
    const [big, text] = [`${formatRupees(wallPhoto.off)} off`, `your next order from ${formatRupees(wallPhoto.from)}, when you send us a photo of your wall`];
    texts.push({ big, text, line: `${big} ${text}`, isGift: false, art: 'wallPhoto' });
  }
  return texts;
}

/** On the home page: every offer with a picture of what comes in the parcel. `posters` are small pictures, at least 12. */
export function OfferBoard({ rules, posters }: { rules: Rules; posters: readonly string[] }) {
  return (
    <ul className={styles.board}>
      {offerTexts(rules).map(({ big, text, isGift, art }) => (
        <li key={big} data-art={art} data-gift={isGift || undefined}>
          <div className={styles.art} aria-hidden="true"><OfferArt art={art} posters={posters} a6={rules.offers.a6} /></div>
          <p>
            <strong>{isGift && <small>From </small>}{big}</strong>
            <span>{text}</span>
          </p>
        </li>
      ))}
    </ul>
  );
}

/** On the page of a poster or a set. */
export const OfferDetails = ({ rules }: { rules: Rules }) => (
  <details>
    <summary>Offers and free gifts</summary>
    <ul>
      {offerTexts(rules).map(({ line }) => <li key={line}>{line}</li>)}
      <li>We pick the surprises from our own posters. You see them when you open the parcel</li>
    </ul>
  </details>
);
