import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, useNavigate, useNavigation } from 'react-router';
import { CardPrint } from '~/components/photo-print';
import { PhotoItemRow } from '~/components/photo-item-row';
import { OfferSteps } from '~/components/offers';
import { Stepper } from '~/components/stepper';
import { WallPicture } from '~/components/wall-picture';
import { RobotCheck, type RobotCheckHandle } from '~/components/robot-check';
import { UploadList } from '~/components/upload-list';
import { env } from '~/config/env.server';
import { shopData } from '~/data/index.server';
import { lighter } from '~/domain/catalogue';
import { layoutOf, sizesOf } from '~/domain/arrange';
import { formatRupees } from '~/domain/money';
import { describePhotoTimes, posterPrice, priceWall, quoteBag, type Handover, type ShopRules } from '~/domain/pricing';
import { sheetsText, toCard } from '~/domain/sets';
import { POSTER_LABEL } from '~/domain/sizes';
import { formatSizeCm } from '~/domain/units';
import { EMPTY_WALL, type WallTemplate } from '~/domain/walls';
import { hasPhotos, photosFor, readBag, useBag, type PosterGroup, type SetGroup, type WallGroup } from '~/lib/bag';
import { keepLastOrder, keepOrder, useAttempt, useLastOrder } from '~/lib/checkout';
import { cutOf, paperOf } from '~/lib/own-photos';
import { ownProducts, usePhotoBox } from '~/lib/photo-box';
import { photoUses } from '~/lib/photo-uses';
import { readyPhotos } from '~/lib/ready-photos';
import { productLink } from '~/lib/shop-link';
import { useHydrated } from '~/lib/use-hydrated';
import { useSendOrder, type SendResult, type Step } from '~/lib/use-send-order';
import { SAMPLE_PHOTOS, samplePicture } from '~/lib/photos';
import { startingWall, wallLink } from '~/lib/wall-link';
import { describeBlocker, type OrderRequest } from '~/orders/order';
import type { Route } from './+types/cart';
import styles from './cart.module.css';

export async function loader() {
  const [walls, older, products, sets, rules] = await Promise.all([
    shopData.walls(),
    shopData.olderWalls(),
    shopData.products(),
    shopData.sets(),
    shopData.rules(),
  ]);
  // Null in the demo, which sends no photos and saves nothing
  return { walls: [...walls, ...older], products: products.map(lighter), sets: sets.map(toCard), rules, siteKey: env.APP_MODE === 'live' ? env.TURNSTILE_SITE_KEY : null };
}

export const meta: Route.MetaFunction = () => [
  { title: 'Your bag | Pro Posters' },
  { name: 'robots', content: 'noindex' },
];

const ENLARGED = 'Bigger than the original design. We check it before we print.';
const NOT_SAVED = 'We could not reach the shop, so your order was not saved. Your bag is safe. Check your connection and try again.';

/** The server's answer, and the bag it was about. A later change to the bag makes it out of date. */
type Answer = { about: string; result: SendResult['result'] };

const BUSY: Record<Exclude<Step, 'idle'>, string> = {
  preparing: 'Preparing your photos…',
  checking: 'Checking your order…',
  sending: 'Sending your photos…',
  saving: 'Saving your order…',
};

export default function Cart({ loaderData }: Route.ComponentProps) {
  const { walls, products, sets, rules, siteKey } = loaderData;
  const hydrated = useHydrated();
  const navigate = useNavigate();
  const leaving = useNavigation().location?.pathname === '/order-sent';
  const { items, remove, setQuantity } = useBag();
  const [handover, setHandover] = useState<Handover>('delivery');
  const [firstName, setFirstName] = useState('');
  const [address, setAddress] = useState('');
  const [town, setTown] = useState('');
  const [pin, setPin] = useState('');
  const [mayPrint, setMayPrint] = useState(false);
  const box = usePhotoBox();
  const [answer, setAnswer] = useState<Answer | null>(null);
  const { step, sending, send, retry, cancel } = useSendOrder();
  const { last } = useLastOrder();
  const { replaces } = useAttempt();
  const robot = useRef<RobotCheckHandle>(null);
  const inFlight = useRef(false);
  const nameField = useRef<HTMLInputElement>(null);
  const addressField = useRef<HTMLTextAreaElement>(null);
  const townField = useRef<HTMLInputElement>(null);
  const pinField = useRef<HTMLInputElement>(null);
  const rightsField = useRef<HTMLInputElement>(null);
  const problem = useRef<HTMLParagraphElement>(null);

  // Takes the customer to the message. An effect runs after React has drawn it, so it is there.
  useEffect(() => {
    if (answer?.result.status === 'fieldErrors') {
      const wrong = answer.result.errors;
      const first = wrong.firstName ? nameField : wrong.address ? addressField : wrong.town ? townField : wrong.pin ? pinField : rightsField;
      first.current?.focus();
    } else if (answer) {
      problem.current?.focus();
    }
  }, [answer]);

  if (!hydrated) {
    return (
      <main className="section">
        <h1>Your bag</h1>
        <p>Opening your bag…</p>
      </main>
    );
  }
  if (items.length === 0) {
    return (
      <main className="section">
        <h1>Your bag is empty</h1>
        {last ? (
          <p className={styles.emptyText}>
            Your order {last.order.reference} is {last.order.saved ? 'saved' : 'ready'}. <Link to="/order-sent">See your message</Link>
          </p>
        ) : (
          <p className={styles.emptyText}>Take a combo pack, or pick single posters.</p>
        )}
        <div className={styles.emptyActions}>
          <Link to="/packs" className="button">
            See combo packs
          </Link>
          <Link to="/shop" className="button button-quiet">
            All posters
          </Link>
        </div>
      </main>
    );
  }

  const { groups, gone } = readBag(items, walls, [...products, ...ownProducts(box)], sets);
  const isMissing = (item: (typeof items)[number]) =>
    box.status !== 'opening' && photosFor(item, box.cuts).some((id) => !box.photos.some((photo) => photo.id === id));
  const missing = items.some(isMissing);
  const withPhotos = hasPhotos(items);
  const about = JSON.stringify([items, handover]);
  const result = answer?.about === about ? answer.result : null;
  const changedQuote = result?.status === 'priceChanged' ? result.quote : null;
  const ownQuote = quoteBag(groups.map(({ line }) => line), handover, rules);
  const quote = changedQuote ?? ownQuote;
  const errors = result?.status === 'fieldErrors' ? result.errors : {};
  const storeFull = result?.status === 'storeFull';
  const busy = step !== 'idle' || leaving;
  const problemText =
    result?.status === 'refused' ? result.message
    : storeFull ? 'We have no room for more photos just now. Save your order, then send us the photos on WhatsApp.'
    : result?.status === 'failed' ? NOT_SAVED
    : [...(missing ? ['A photo in your bag is not on this phone any more.'] : []), ...quote.blockers.map(describeBlocker)].join(' ');
  // Reached before they are added: from then on they cost nothing
  const freePhotos = quote.steps.some(({ offer, addMore }) => offer === 'photos' && addMore === 0);
  const offerFour = quote.canAddPhotos && !items.some(({ kind }) => kind === 'addOn');
  const onlyQuote = quote.quoteNeeded && quote.knownTotal === 0;

  async function order(event: FormEvent) {
    event.preventDefault();
    // A ref, because a second tap can arrive before the disabled button is on screen.
    if (inFlight.current) return;
    if (quote.blockers.length > 0 || missing) {
      problem.current?.focus();
      return;
    }
    inFlight.current = true;
    const designs = items.flatMap((item) => (item.kind === 'wall' ? item.designs : item.kind === 'poster' ? [item.design] : []));
    const cuts = box.cuts.filter(({ id }) => designs.some((design) => cutOf(design) === id));
    const request: OrderRequest = {
      items, handover, firstName, ...(handover === 'delivery' ? { address, town, pin } : { address: '', town: '', pin: '' }), mayPrint, shownTotal: quote.knownTotal,
      cuts: cuts.map(({ id, photo, crop, wide }) => ({ id, photo, crop, wide })),
      photosLater: storeFull,
    };
    const sent = await send({
      request,
      photos: async () => (siteKey === null || storeFull ? [] : readyPhotos(box.photos, photoUses(groups, cuts, box.photos, rules.stripBorders))),
      robotToken: async () => (siteKey === null ? '' : robot.current!.take()),
    });
    inFlight.current = false;
    if (sent?.result.status === 'ready') {
      keepOrder(sent.result.order, sent.checkout);
      navigate('/order-sent');
    } else if (sent) {
      setAnswer({ about, result: sent.result });
    }
  }
  const stopSending = () => {
    inFlight.current = false;
    cancel();
  };

  return (
    <main className={styles.page}>
      <div className={styles.bag}>
        <h1>Your bag</h1>
        {replaces && (
          <p className={`notice ${styles.changing}`}>
            You are changing order {replaces.reference}. The new order takes its place.{' '}
            <button type="button" className={styles.remove} onClick={keepLastOrder}>Keep both orders</button>
          </p>
        )}
        <ul className={styles.groups} inert={busy}>
          {groups.map((group) => {
            const { id } = group.item;
            const row = {
              rules,
              missing: isMissing(group.item),
              onRemove: () => remove(id),
              onQuantity: (quantity: number) => setQuantity(id, quantity),
            };
            switch (group.kind) {
              case 'wall':
                return <WallItemRow key={id} group={group} {...row} />;
              case 'poster':
                return <PosterItemRow key={id} group={group} {...row} />;
              case 'set':
                return <SetItemRow key={id} group={group} {...row} />;
              case 'photos':
                return <PhotoItemRow key={id} group={group} photos={box.photos} classes={ROW} {...row} />;
            }
          })}
          {gone.map((item) => (
            <li key={item.id} className={styles.gone}>
              <p>
                <strong>
                  {item.kind === 'wall' ? 'This wall has a design that is' : item.kind === 'set' ? 'This set is' : 'This print is'} no longer sold.
                </strong> Remove it to go on.
              </p>
              <button type="button" className={styles.remove} onClick={() => remove(item.id)}>
                Remove
              </button>
            </li>
          ))}
        </ul>
        <OfferSteps quote={quote} rules={rules} />
        {offerFour && (
          <Link to="/customize/prints?four=1" className={styles.offer}>
            <span>
              <strong>Add 4 of your photos{freePhotos ? ', free' : ` for ${formatRupees(rules.cardAddOn)}`}</strong>
              Polaroid-style, with a caption. Only next to a poster or a wall.
            </span>
            <span className={styles.offerCards} aria-hidden="true">
              {[1, 5].map((photo) => <CardPrint key={photo} picture={samplePicture(SAMPLE_PHOTOS[photo]!.small)} />)}
            </span>
          </Link>
        )}
        <div className={styles.more}>
          <Link to="/shop" className="text-link">Add more posters</Link>
          <Link to="/customize" className="text-link">Print your photos</Link>
        </div>
      </div>

      <form id="order" className={styles.form} onSubmit={order} noValidate>
        <fieldset className={styles.handover} disabled={busy}>
          <legend>How should we get it to you?</legend>
          {([['delivery', 'Deliver it'], ['pickup', 'I’ll pick it up']] as const).map(([value, label]) => (
            <label key={value}>
              <input type="radio" name="handover" value={value} checked={handover === value} onChange={() => setHandover(value)} />
              {label}
            </label>
          ))}
        </fieldset>

        <fieldset className={styles.fields} disabled={busy}>
          <div>
            <label htmlFor="first-name">First name</label>
            <input
              ref={nameField}
              id="first-name"
              autoComplete="given-name"
              maxLength={60}
              value={firstName}
              onChange={(event) => setFirstName(event.target.value)}
              aria-invalid={Boolean(errors.firstName)}
              aria-describedby={errors.firstName ? 'first-name-error' : undefined}
            />
            {errors.firstName && <p id="first-name-error" className={styles.error}>{errors.firstName}</p>}
          </div>
          {handover === 'delivery' && (
            <>
              <div>
                <label htmlFor="address">House number, street and area</label>
                <textarea
                  ref={addressField}
                  id="address"
                  rows={2}
                  autoComplete="street-address"
                  maxLength={240}
                  value={address}
                  onChange={(event) => setAddress(event.target.value)}
                  aria-invalid={Boolean(errors.address)}
                  aria-describedby={errors.address ? 'address-error' : undefined}
                />
                {errors.address && <p id="address-error" className={styles.error}>{errors.address}</p>}
              </div>
              <div className={styles.place}>
                <div>
                  <label htmlFor="town">Town or city</label>
                  <input
                    ref={townField}
                    id="town"
                    autoComplete="address-level2"
                    maxLength={60}
                    value={town}
                    onChange={(event) => setTown(event.target.value)}
                    aria-invalid={Boolean(errors.town)}
                    aria-describedby={errors.town ? 'town-error' : undefined}
                  />
                  {errors.town && <p id="town-error" className={styles.error}>{errors.town}</p>}
                </div>
                <div>
                  <label htmlFor="pin">PIN code</label>
                  <input
                    ref={pinField}
                    id="pin"
                    inputMode="numeric"
                    autoComplete="postal-code"
                    maxLength={7}
                    value={pin}
                    onChange={(event) => setPin(event.target.value)}
                    aria-invalid={Boolean(errors.pin)}
                    aria-describedby={errors.pin ? 'pin-help pin-error' : 'pin-help'}
                  />
                  {errors.pin && <p id="pin-error" className={styles.error}>{errors.pin}</p>}
                </div>
              </div>
              <p id="pin-help" className={styles.help}>We deliver in Tamil Nadu.</p>
            </>
          )}
        </fieldset>

        {withPhotos && (
          <div className={styles.rights}>
            <label>
              <input
                ref={rightsField}
                type="checkbox"
                checked={mayPrint}
                disabled={busy}
                onChange={(event) => setMayPrint(event.target.checked)}
                aria-invalid={Boolean(errors.mayPrint) && !mayPrint}
                aria-describedby={errors.mayPrint ? 'rights-error rights-help' : 'rights-help'}
              />
              These photos are mine, or I have permission to print them.
            </label>
            {errors.mayPrint && !mayPrint && <p id="rights-error" className={styles.error}>{errors.mayPrint}</p>}
            <p id="rights-help" className={styles.help}>
              Prints of your own photos cannot be returned. {describePhotoTimes(rules.photoTimes)}
            </p>
          </div>
        )}

        <dl className={styles.totals}>
          {!onlyQuote && <div><dt>Prints</dt><dd>{formatRupees(quote.prints + quote.saved.a6 + quote.saved.photos)}</dd></div>}
          {quote.saved.a6 > 0 && <div><dt>{quote.free.a6} A6 posters free</dt><dd>−{formatRupees(quote.saved.a6)}</dd></div>}
          {quote.saved.photos > 0 && <div><dt>4 of your photos free</dt><dd>−{formatRupees(quote.saved.photos)}</dd></div>}
          {quote.quoteNeeded && <div><dt>Custom design</dt><dd>Quote needed</dd></div>}
          {handover === 'delivery' && (
            <div><dt>Delivery</dt><dd>{quote.delivery === 0 ? 'Free' : quote.delivery === null ? 'With your quote' : formatRupees(quote.delivery)}</dd></div>
          )}
        </dl>

        <div aria-live="polite">
          {changedQuote ? (
            <p ref={problem} tabIndex={-1} className="notice">
              Our prices changed while your bag was open. The total was {formatRupees(ownQuote.knownTotal)} and is
              now <strong>{formatRupees(changedQuote.knownTotal)}</strong>. Accept it to go on.
            </p>
          ) : problemText ? (
            <p ref={problem} tabIndex={-1} className="notice">{problemText}</p>
          ) : null}
        </div>
        {sending.length > 0 && (
          <UploadList sending={sending} photos={box.photos} saving={step === 'saving'} onRetry={retry} onCancel={stopSending} />
        )}
        {siteKey !== null && <RobotCheck siteKey={siteKey} ref={robot} />}
      </form>

      {/* Outside the form, so on a phone it stays in reach along the whole bag */}
      <div className={styles.finish}>
        <p>
          <span>{quote.quoteNeeded && !onlyQuote ? 'Total + quote' : 'Total'}</span> {onlyQuote ? 'Quote needed' : formatRupees(quote.knownTotal)}
        </p>
        <button type="submit" form="order" className="button" disabled={busy || gone.length > 0}>
          {busy ? BUSY[step === 'idle' ? 'saving' : step] : changedQuote ? `Accept ${formatRupees(changedQuote.knownTotal)}` : storeFull ? 'Save without photos' : 'Order on WhatsApp'}
        </button>
      </div>
      <nav aria-label="Before you order" className={styles.policies}>
        <Link to="/shipping" className="text-link">Delivery</Link>
        <Link to="/returns" className="text-link">Returns and refunds</Link>
        <Link to="/privacy" className="text-link">Privacy</Link>
      </nav>
    </main>
  );
}

interface RowProps<Group> {
  group: Group;
  rules: ShopRules;
  /** A photo it needs is not on this phone. */
  missing: boolean;
  onRemove: () => void;
}

const ROW = {
  group: styles.group!,
  actions: styles.actions!,
  remove: styles.remove!,
  price: styles.price!,
  error: styles.error!,
};
const PHOTO_GONE = 'A photo is not on this phone any more. Edit this and pick another.';

function PosterItemRow({
  group: { item, product },
  rules,
  missing,
  onRemove,
  onQuantity,
}: RowProps<PosterGroup> & { onQuantity: (quantity: number) => void }) {
  const { size, quantity } = item;
  const name = `${product.title}, ${POSTER_LABEL[size]}`;
  const editOwn = product.own && `/customize/poster?edit=${encodeURIComponent(item.id)}`;
  return (
    <li className={styles.group}>
      <div className={styles.single} data-size={size} data-wide={product.wide}>
        <img src={product.imageSmall} alt="" />
      </div>
      <div>
        <h2>
          <Link to={editOwn ?? productLink(product.slug, size)}>{name}</Link>
        </h2>
        <p>{formatSizeCm(paperOf(size, product.wide === true))}</p>
        {product.enlarged?.includes(size) && <p>{product.own ? 'A little soft up close in this size.' : ENLARGED}</p>}
        {missing && <p className={styles.error}>{PHOTO_GONE}</p>}
        <div className={styles.actions}>
          <Stepper label={`How many of ${name}`} value={quantity} onChange={onQuantity} />
          {editOwn && (
            <Link to={editOwn} className="text-link">
              Edit<span className="visually-hidden"> {name}</span>
            </Link>
          )}
          <button type="button" className={styles.remove} onClick={onRemove}>
            Remove<span className="visually-hidden"> {name}</span>
          </button>
        </div>
      </div>
      <p className={styles.price}>{formatRupees(posterPrice(size, rules, product) * quantity)}</p>
    </li>
  );
}

function SetItemRow({ group: { item, set }, onRemove, onQuantity }: RowProps<SetGroup> & { onQuantity: (quantity: number) => void }) {
  const { title, slug, image, price } = set;
  return (
    <li className={styles.group}>
      <div className={styles.set}><img src={image.small} alt="" /></div>
      <div>
        <h2><Link to={`/sets/${slug}`}>{title}</Link></h2>
        <p>{sheetsText(set)}</p>
        <p>{formatSizeCm(set)} on the wall</p>
        <div className={styles.actions}>
          <Stepper label={`How many of ${title}`} value={item.quantity} onChange={onQuantity} />
          <button type="button" className={styles.remove} onClick={onRemove}>
            Remove<span className="visually-hidden"> {title}</span>
          </button>
        </div>
      </div>
      <p className={styles.price}>{formatRupees(price * item.quantity)}</p>
    </li>
  );
}

const wallName = (template: WallTemplate, free: boolean) =>
  template.slug === EMPTY_WALL.slug ? 'Your own wall' : `${template.name} ${template.pack ? 'pack' : 'wall'}${free ? ', your version' : ''}`;

function WallItemRow({ group, rules, missing, onRemove }: RowProps<WallGroup>) {
  const { item, template, prints } = group;
  const { free = null } = item;
  const sizes = sizesOf(template, free);
  const layout = layoutOf(template, item);
  const name = wallName(template, free !== null);
  const start = startingWall(template);
  const editLink = wallLink(
    template,
    {
      designs: item.designs,
      gap: item.gap,
      selected: free ? -1 : start.selected,
      space: item.space ?? start.space,
      free,
      tidy: item.tidy === true,
    },
    { edit: item.id },
  );
  return (
    <li className={styles.group}>
      <WallPicture layout={layout} prints={prints} />
      <div>
        <h2>{name}</h2>
        <p>{formatSizeCm(layout.size)}</p>
        {missing && <p className={styles.error}>{PHOTO_GONE}</p>}
        {prints.some((product, slot) => !product.own && product.enlarged?.includes(sizes[slot]!)) && (
          <p>Some prints are bigger than their original design. We check them before we print.</p>
        )}
        <ul>
          {prints.map((product, slot) => (
            <li key={slot}>
              {product.title}, {POSTER_LABEL[sizes[slot]!]}
            </li>
          ))}
        </ul>
        <div className={styles.actions}>
          <Link to={editLink} className="text-link">
            Edit<span className="visually-hidden"> {name}</span>
          </Link>
          <button type="button" className={styles.remove} onClick={onRemove}>
            Remove<span className="visually-hidden"> {name}</span>
          </button>
        </div>
      </div>
      <p className={styles.price}>{formatRupees(priceWall(template, sizes, rules, prints).total)}</p>
    </li>
  );
}
