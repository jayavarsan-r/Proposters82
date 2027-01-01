import type { CSSProperties } from 'react';
import { Link } from 'react-router';
import { NextIcon } from '~/components/icons';
import { CalendarPrint, CardPrint, StripPrint } from '~/components/photo-print';
import { RoomScene, type RoomPrint } from '~/components/room-scene';
import { shopData } from '~/data/index.server';
import { formatRupees } from '~/domain/money';
import { describePhotoTimes } from '~/domain/pricing';
import { FINISHED } from '~/domain/sizes';
import { formatSizeCm, mm } from '~/domain/units';
import { findSiteUrl, pageMeta } from '~/lib/page-meta';
import { removePhoto, usePhotoBox } from '~/lib/photo-box';
import { SAMPLE_PHOTOS, samplePicture } from '~/lib/photos';
import { WALL_ROOMS } from '~/lib/rooms';
import type { Route } from './+types/customize';
import styles from './customize.module.css';

export const loader = async () => ({ rules: await shopData.rules() });

export const meta: Route.MetaFunction = ({ matches }) =>
  pageMeta({
    title: 'Photo prints and custom photo posters',
    description: 'Your photos as Polaroid-style prints, photo strips and posters in A6, A4 and A3. Crop them yourself and see what we print. Printed in Tamil Nadu.',
    siteUrl: findSiteUrl(matches),
  });

const sample = (index: number) => samplePicture(SAMPLE_PHOTOS[index]!.image);
const ratio = ({ width, height }: { width: number; height: number }) => ({ aspectRatio: `${width} / ${height}` }) as CSSProperties;

const LIVING = WALL_ROOMS[0];
const onWall = (photo: number, size: 'a3' | 'a4', x: number, y: number): RoomPrint => ({
  slug: `sample-${photo}`,
  image: '',
  picture: sample(photo),
  alt: '',
  paper: FINISHED[size],
  x: mm(x),
  y: mm(y),
});
/** Two A4 on either side of an A3, 40 mm apart. */
const POSTERS = [onWall(7, 'a4', 391, 622), onWall(4, 'a3', 641, 560), onWall(2, 'a4', 978, 622)];

/** Which print it should be. Each has its own page, so its editor loads only when it is opened. */
export default function Customize({ loaderData: { rules } }: Route.ComponentProps) {
  const { minimumPieces: least } = rules;
  return (
    <main className={styles.page}>
      <div className={styles.top}>
        <h1>Your photos, on paper</h1>
        <p>Pick a print, choose photos from your phone and crop them yourself. What you see is what we print.</p>
      </div>
      <ul className={styles.tiles}>
        <li data-tile="cards">
          <div className={styles.words}>
            <h2><Link to="/customize/prints">Polaroid-style prints</Link></h2>
            <p>Many at once, with captions. <span>{formatSizeCm(FINISHED.card)}</span>, {least.card} or more.</p>
            <strong>{formatRupees(rules.card)} each</strong>
          </div>
          <div className={styles.cards} aria-hidden="true">
            {[5, 1, 3, 0].map((photo, index) => (
              <div key={photo} style={ratio(FINISHED.card)}><CardPrint picture={sample(photo)} caption={['Marina, 6 pm', '', 'Diwali', ''][index]!} /></div>
            ))}
          </div>
          <NextIcon />
        </li>
        <li data-tile="strip">
          <div className={styles.words}>
            <h2><Link to="/customize/strip">Photo strips</Link></h2>
            <p>Four photos and a line of text. <span>{formatSizeCm(FINISHED.stripWide)}</span>, {least.strip} or more.</p>
            <strong>{formatRupees(rules.strip)} each</strong>
          </div>
          <div className={styles.strips} aria-hidden="true">
            {[4, 0].map((first, index) => (
              <div key={first} style={ratio(FINISHED.stripWide)}>
                <StripPrint pictures={[0, 1, 2, 3].map((step) => sample((first + step) % SAMPLE_PHOTOS.length))} caption={['Weekend', 'Batch of 2026'][index]!} borders={rules.stripBorders} />
              </div>
            ))}
          </div>
          <NextIcon />
        </li>
        <li data-tile="poster">
          <RoomScene room={LIVING} look={{ x: mm(1740), y: mm(1210), zoom: 1.95 }} prints={POSTERS} className={styles.room} />
          <div className={styles.words}>
            <h2><Link to="/customize/poster">Posters</Link></h2>
            <p>One photo on A6, A4 or A3, or a whole wall of them.</p>
            <strong>from {formatRupees(rules.poster.a6)}</strong>
          </div>
          <NextIcon />
        </li>
        <li data-tile="design">
          <div className={styles.words}>
            <h2><Link to="/customize/design">Made for you</Link></h2>
            <p>A birthday, a team, a film title with your face on it. We draw it.</p>
            <strong>Quote needed</strong>
          </div>
          <div className={styles.madeFor} aria-hidden="true">
            <img src={SAMPLE_PHOTOS[6]!.image} alt="" loading="lazy" />
            <span>Anu</span>
            <span>turns 21</span>
          </div>
          <NextIcon />
        </li>
        {rules.calendar !== null && (
          <li data-tile="calendar">
            <div className={styles.words}>
              <h2><Link to="/customize/calendar">Photo calendar</Link></h2>
              <p>Twelve cards, one photo for each month.</p>
              <strong>{formatRupees(rules.calendar)}</strong>
            </div>
            <div className={styles.months} aria-hidden="true">
              {[7, 2, 5].map((photo, index) => (
                <div key={photo} style={ratio(FINISHED.calendarCard)}><CalendarPrint picture={sample(photo)} year={2027} month={index + 1} /></div>
              ))}
            </div>
            <NextIcon />
          </li>
        )}
      </ul>
      <PhotosHere />
      <section className={styles.promise} aria-labelledby="promise-title">
        <h2 id="promise-title">What happens to your photos</h2>
        <dl>
          <div>
            <dt>Before you order</dt>
            <dd>They stay in this browser on your phone. We take out where and when they were taken.</dd>
          </div>
          <div>
            <dt>When you order</dt>
            <dd>We get only the photos in your bag, and only the shop can open them.</dd>
          </div>
          <div>
            <dt>Afterwards</dt>
            <dd>{describePhotoTimes(rules.photoTimes)}</dd>
          </div>
        </dl>
      </section>
    </main>
  );
}

/** Every photo this browser keeps, with a way to take each one off. Nothing at all when there are none. */
function PhotosHere() {
  const { photos } = usePhotoBox();
  if (photos.length === 0) return null;
  return (
    <section id="photos" className={styles.here} aria-labelledby="here-title">
      <h2 id="here-title">Photos on this phone</h2>
      <p>Taking one off here does not touch your gallery. Prints in your bag need theirs.</p>
      <ul>
        {photos.map(({ id, small }, index) => (
          <li key={id}>
            <img src={small} alt="" />
            <button type="button" onClick={() => void removePhoto(id)}>
              Take off<span className="visually-hidden"> photo {index + 1}</span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
