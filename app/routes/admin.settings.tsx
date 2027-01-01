import { useRef, useState, type ReactNode } from 'react';
import { data, useFetcher } from 'react-router';
import { StripPrint } from '~/components/photo-print';
import { Field, Rupees } from '~/components/portal/act';
import styles from '~/components/portal/settings.module.css';
import { STARTING_TEXTS } from '~/data/starting-texts';
import { whatsappLink } from '~/domain/order-message';
import { BLANK, POLICY_NAMES, type PolicyName } from '~/domain/policies';
import type { ShopRules } from '~/domain/pricing';
import { FINISHED, stripFrames } from '~/domain/sizes';
import { SAMPLE_PHOTOS, samplePicture } from '~/lib/photos';
import { answer, ask, maybeRupees, readFields, refuse, someRupees, type Outcome } from '~/owner/portal.server';
import { requireOwner } from '~/owner/session.server';
import { changedParts, POLICIES, settingsFields, settingsSchema, type Settings } from '~/owner/settings';
import type { Route } from './+types/admin.settings';

export async function loader({ request }: Route.LoaderArgs) {
  const owner = await requireOwner(request);
  return data({ settings: await ask(owner, settingsSchema, 'all_settings') }, { headers: owner.headers });
}

const price = someRupees.refine((paise) => paise > 0, 'Every price needs at least ₹1.');
/** A photo on a strip gets too small to be nice below this. In Hmm. */
const SMALLEST_PHOTO = 1500;

export async function action({ request }: Route.ActionArgs) {
  const owner = await requireOwner(request);
  const form = await request.formData();
  const { fields, problem } = readFields(form, {
    ...settingsFields, a3: price, a4: price, a6: price, card: price, strip: price, cardAddOn: price, calendar: maybeRupees,
    cardsFrom: maybeRupees, postersFrom: maybeRupees, photosFrom: maybeRupees, wallOff: maybeRupees, wallFrom: someRupees,
    delivery: someRupees, freeFrom: someRupees, minimumOrder: someRupees,
  });
  if (problem !== null) return refuse(owner, problem);
  const stripBorders = { side: fields.side, top: fields.top, gap: fields.gap, bottom: fields.bottom };
  if ([FINISHED.stripWide, FINISHED.stripSlim].some((paper) => stripFrames(paper, stripBorders).photo.height < SMALLEST_PHOTO)) {
    return refuse(owner, 'With this much white, the photos on a strip get smaller than 15 mm. Take a little less.');
  }

  if (fields.a6Free >= fields.a6Of) return refuse(owner, 'Of a number of A6 posters, fewer than all can be free.');

  const now = await ask(owner, settingsSchema, 'all_settings');
  const templates: Settings['templates'] = [];
  for (const template of now.templates) {
    const cost = someRupees.safeParse(form.get(`cost-${template.slug}`));
    if (!cost.success) return refuse(owner, `${template.name}: type whole rupees, such as 25.`);
    templates.push({ ...template, cost: cost.data, on: template.slug === 'a3Short' ? form.get('a3Short') === 'on' : template.on });
  }
  const rules: ShopRules = {
    poster: { a3: fields.a3, a4: fields.a4, a6: fields.a6 }, card: fields.card, strip: fields.strip, cardAddOn: fields.cardAddOn, calendar: fields.calendar,
    minimumPieces: { a6: fields.leastA6, card: fields.leastCard, strip: fields.leastStrip },
    delivery: { charge: fields.delivery, freeFrom: fields.freeFrom, minimumOrder: fields.minimumOrder },
    offers: {
      cards: { from: fields.cardsFrom, count: fields.cardsCount }, posters: { from: fields.postersFrom, count: fields.postersCount }, photos: { from: fields.photosFrom },
      a6: { of: fields.a6Of, free: fields.a6Free }, wallPhoto: { off: fields.wallOff, from: fields.wallFrom },
    },
    stripBorders, photoTimes: { unfinishedHours: fields.unfinishedHours, unconfirmedDays: fields.unconfirmedDays, closedDays: fields.closedDays },
  };
  const next = {
    whatsappNumber: fields.whatsapp, stallAddress: fields.stallAddress || null, stallHours: fields.stallHours || null, sheetMargin: fields.margin,
    templates, policies: Object.fromEntries(POLICY_NAMES.map((name) => [name, fields[name]])),
  };
  const before = { ...now, policies: Object.fromEntries(POLICY_NAMES.map((name) => [name, now.policies[name] ?? ''])) };
  const newRules = changedParts(now.rules, rules);
  const parts = { ...changedParts<Partial<Settings>>(before, next), ...(Object.keys(newRules).length > 0 && { rules: newRules }) };
  // Null would mean "not given" to the database, and it takes empty text for none
  const sent = Object.fromEntries(Object.entries(parts).map(([name, value]) => [name, value ?? '']));
  if (Object.keys(sent).length > 0) await owner.supabase.asOwner(owner.token, 'save_settings', { p_settings: sent });
  return answer(owner, null);
}

const Part = ({ id, title, lead, children }: { id: string; title: string; lead?: string; children: ReactNode }) => (
  <section id={id} aria-labelledby={`${id}-title`} className={styles.part}>
    <div><h2 id={`${id}-title`}>{title}</h2>{lead && <p>{lead}</p>}</div>
    <div className={styles.fields}>{children}</div>
  </section>
);
const Amount = ({ id, label, value, unit, onChange }: { id: string; label: string; value: number; unit: string; onChange?: (text: string) => void }) => (
  <Field id={id} label={label}>
    {(field) => <span className={styles.unit} data-unit={unit}><input id={field} name={id} inputMode="decimal" autoComplete="off" maxLength={5} defaultValue={value} onChange={onChange && ((event) => onChange(event.target.value))} /></span>}
  </Field>
);

/** One text of the help pages. An empty one can start from ours. */
function ShopText({ name, text }: { name: PolicyName; text: string }) {
  const box = useRef<HTMLTextAreaElement>(null);
  const [empty, setEmpty] = useState(text === '');
  const { label, help } = POLICIES[name];
  return (
    <div className={styles.wide}>
      <Field id={name} label={label} help={help}>
        {(field, about) => <textarea ref={box} id={field} name={name} rows={5} defaultValue={text} maxLength={5000} aria-describedby={about} onChange={(event) => setEmpty(event.target.value === '')} />}
      </Field>
      {empty && (
        <button
          type="button"
          className={styles.start}
          onClick={() => {
            box.current!.value = STARTING_TEXTS[name];
            box.current!.focus();
            setEmpty(false);
          }}
        >
          Start with our text<span className="visually-hidden"> for {label}. It has gaps, written {BLANK}, for you to fill in</span>
        </button>
      )}
    </div>
  );
}

export default function AdminSettings({ loaderData: { settings } }: Route.ComponentProps) {
  const fetcher = useFetcher<Outcome>();
  const busy = fetcher.state !== 'idle';
  const { rules, whatsappNumber, stallAddress, stallHours, policies, sheetMargin, templates } = settings;
  const [borders, setBorders] = useState(rules.stripBorders);
  // While somebody types, a number may be missing or wrong. Then the picture keeps the last good one
  const tryBorder = (part: keyof typeof borders) => (text: string) => {
    const next = { ...borders, [part]: Math.round(Number(text) * 100) };
    if (Number(text) > 0 && stripFrames(FINISHED.stripWide, next).photo.height >= SMALLEST_PHOTO) setBorders(next);
  };
  return (
    <>
      <h1>Settings</h1>
      <fetcher.Form method="post" className={styles.form}>
        <Part id="shop" title="WhatsApp and stall" lead="Customers send their order to this number.">
          <Field id="whatsapp" label="WhatsApp number">
            {(field) => <input id={field} name="whatsapp" type="tel" autoComplete="off" placeholder="98765 43210" defaultValue={whatsappNumber ? `+${whatsappNumber}` : ''} />}
          </Field>
          {whatsappNumber && <p className={styles.wide}><a href={whatsappLink(whatsappNumber, 'Test from the portal')} target="_blank" rel="noopener noreferrer" className="text-link">Open a chat with +{whatsappNumber}</a></p>}
          <div className={styles.wide}>
            <Field id="stallAddress" label="Stall address">{(field) => <textarea id={field} name="stallAddress" rows={3} defaultValue={stallAddress ?? ''} maxLength={300} />}</Field>
          </div>
          <div className={styles.wide}>
            <Field id="stallHours" label="Opening hours">{(field) => <textarea id={field} name="stallHours" rows={2} defaultValue={stallHours ?? ''} maxLength={200} />}</Field>
          </div>
        </Part>

        <Part id="prices" title="Prices" lead="For one print. A design can have its own price on its page.">
          <Rupees id="a3" name="a3" label="A3 poster" value={rules.poster.a3} />
          <Rupees id="a4" name="a4" label="A4 poster" value={rules.poster.a4} />
          <Rupees id="a6" name="a6" label="A6 poster" value={rules.poster.a6} />
          <Rupees id="card" name="card" label="Polaroid-style card" value={rules.card} />
          <Rupees id="strip" name="strip" label="Photo strip" value={rules.strip} />
          <Rupees id="cardAddOn" name="cardAddOn" label="Card beside posters" value={rules.cardAddOn} />
          <Amount id="leastA6" label="Fewest A6" value={rules.minimumPieces.a6} unit="prints" />
          <Amount id="leastCard" label="Fewest cards" value={rules.minimumPieces.card} unit="cards" />
          <Amount id="leastStrip" label="Fewest strips" value={rules.minimumPieces.strip} unit="strips" />
          <Rupees id="calendar" name="calendar" label="Calendar" help="Empty keeps it out of the shop" value={rules.calendar} />
        </Part>

        <Part id="delivery" title="Delivery" lead="Pickup at the stall is always free.">
          <Rupees id="delivery-charge" name="delivery" label="Charge" value={rules.delivery.charge} />
          <Rupees id="freeFrom" name="freeFrom" label="Free from" value={rules.delivery.freeFrom} />
          <Rupees id="minimumOrder" name="minimumOrder" label="Smallest order to deliver" value={rules.delivery.minimumOrder} />
        </Part>

        <Part id="offers" title="Offers" lead="Empty switches one off. Gifts come from our own posters, and each order shows which ones to pack.">
          <Rupees id="cardsFrom" name="cardsFrom" label="Surprise prints from" value={rules.offers.cards.from} />
          <Amount id="cardsCount" label="How many" value={rules.offers.cards.count} unit="prints" />
          <Rupees id="postersFrom" name="postersFrom" label="Mystery A4 posters from" value={rules.offers.posters.from} />
          <Amount id="postersCount" label="How many" value={rules.offers.posters.count} unit="posters" />
          <Rupees id="photosFrom" name="photosFrom" label="4 own photos free from" value={rules.offers.photos.from} />
          <Amount id="a6Of" label="Of this many A6" value={rules.offers.a6.of} unit="posters" />
          <Amount id="a6Free" label="this many are free" value={rules.offers.a6.free} unit="posters" />
          <Rupees id="wallOff" name="wallOff" label="Off for a photo of the wall" help="Type it as the discount of their next order" value={rules.offers.wallPhoto.off} />
          <Rupees id="wallFrom" name="wallFrom" label="When that order is at least" value={rules.offers.wallPhoto.from} />
        </Part>

        <Part id="strips" title="White on a photo strip" lead="The photos take the rest of the paper. Orders keep the borders they were made with.">
          <Amount id="side" label="Sides" value={rules.stripBorders.side / 100} unit="mm" onChange={tryBorder('side')} />
          <Amount id="top" label="Top" value={rules.stripBorders.top / 100} unit="mm" onChange={tryBorder('top')} />
          <Amount id="gap" label="Between photos" value={rules.stripBorders.gap / 100} unit="mm" onChange={tryBorder('gap')} />
          <Amount id="bottom" label="Bottom, for the words" value={rules.stripBorders.bottom / 100} unit="mm" onChange={tryBorder('bottom')} />
          <div className={styles.strip} aria-hidden="true"><StripPrint pictures={SAMPLE_PHOTOS.slice(0, 4).map(({ small }) => samplePicture(small))} caption="Weekend" borders={borders} /></div>
        </Part>

        <Part id="print" title="Print sheets" lead="What one sheet costs you, with paper and ink. The money report counts it.">
          {templates.map(({ slug, name, cost }) => <Rupees key={slug} id={`cost-${slug}`} name={`cost-${slug}`} label={name} value={cost} />)}
          <label className={styles.check}>
            <input type="checkbox" name="a3Short" defaultChecked={templates.some(({ slug, on }) => slug === 'a3Short' && on)} />
            <span>Offer the 280 × 420 mm A3 when I plan sheets <span>It is 17 mm narrower than a real A3 and leaves room for strips. The shop promises 29.7 × 42 cm, so ask the customer first.</span></span>
          </label>
          <Amount id="margin" label="White edge your printer needs" value={sheetMargin / 100} unit="mm" />
        </Part>

        <Part id="photos" title="Deleting photos and addresses" lead="The daily job deletes customers’ photos after this time, and their addresses with them.">
          <Amount id="unfinishedHours" label="Order not finished" value={rules.photoTimes.unfinishedHours} unit="hours" />
          <Amount id="unconfirmedDays" label="Order not confirmed" value={rules.photoTimes.unconfirmedDays} unit="days" />
          <Amount id="closedDays" label="Delivered or cancelled" value={rules.photoTimes.closedDays} unit="days" />
        </Part>

        <Part id="policies" title="Shop texts" lead="For the pages Delivery, Returns, Privacy and Contact. An empty line starts a new part, “- ” a point, “# ” a title.">
          {POLICY_NAMES.map((name) => <ShopText key={name} name={name} text={policies[name] ?? ''} />)}
        </Part>

        <div className={styles.save}>
          <p role="alert">{busy ? '' : fetcher.data?.problem}</p>
          <p role="status">{!busy && fetcher.data?.problem === null && 'Saved.'}</p>
          <button type="submit" className="button" disabled={busy}>{busy ? 'Saving…' : 'Save settings'}</button>
        </div>
      </fetcher.Form>
    </>
  );
}
