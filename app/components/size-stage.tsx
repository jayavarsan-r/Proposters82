import type { EvenWall } from '~/domain/even-wall';
import type { ToolPoster } from '~/data/tool-posters';
import { FINISHED } from '~/domain/sizes';
import { formatCm, mm, type Hmm } from '~/domain/units';
import { SAMPLE_PHOTOS, samplePicture } from '~/lib/photos';
import { CardPrint, StripPrint } from './photo-print';
import { BELOW, Scenery } from './scenery';
import styles from './size-stage.module.css';

/** The prints the tool knows. The last two are made of the customer's photos. */
export type ToolSize = 'a3' | 'a4' | 'a6' | 'strip' | 'card';
export const paperOf = (size: ToolSize) => (size === 'strip' ? FINISHED.stripWide : FINISHED[size]);

const ASIDE = mm(90);
/** Room for the number over the prints. */
const ABOVE = mm(100);
/** The shape of the picture: a little wider than high. */
const SHAPE = 1.24;

interface SizeStageProps {
  wall: EvenWall;
  size: ToolSize;
  posters: readonly ToolPoster[];
}

/** A wall with its prints, to scale with what stands below, and how wide and high they are together. Decorative: the words beside it say the same. */
export function SizeStage({ wall, size, posters }: SizeStageProps) {
  const { space, places, size: set } = wall;
  const paper = paperOf(size);
  const high = space.height + ABOVE + BELOW[space.over] * 100;
  const width = Math.max(space.width + 2 * ASIDE, high * SHAPE);
  const height = width / SHAPE;
  const left = (space.width - width) / 2;
  const top = space.height + BELOW[space.over] * 100 - height;
  const box = (x: Hmm, y: Hmm, wide: Hmm, tall: Hmm) => ({
    left: `${((x - left) / width) * 100}%`, top: `${((y - top) / height) * 100}%`, width: `${(wide / width) * 100}%`, height: `${(tall / height) * 100}%`,
  });
  const x = Math.min(...places.map((place) => place.x));
  const y = Math.min(...places.map((place) => place.y));
  const photo = (at: number) => samplePicture(SAMPLE_PHOTOS[at % SAMPLE_PHOTOS.length]!.small);
  return (
    <div className={styles.stage} style={{ aspectRatio: SHAPE }} aria-hidden="true">
      <svg viewBox={`${left / 100} ${top / 100} ${width / 100} ${height / 100}`}><Scenery space={space} /></svg>
      {places.map((place, at) => (
        <span key={at} className={styles.print} style={box(place.x, place.y, paper.width, paper.height)}>
          {size === 'card' ? <CardPrint picture={photo(at)} />
            : size === 'strip' ? <StripPrint pictures={[0, 1, 2, 3].map((part) => photo(at * 3 + part))} />
            : <img src={posters[at % posters.length]?.imageSmall} alt="" loading="lazy" />}
        </span>
      ))}
      <span className={styles.across} style={box(x, y, set.width, 0)}><b>{formatCm(set.width)} cm</b></span>
      <span className={styles.down} style={box(x + set.width, y, 0, set.height)}><b>{formatCm(set.height)} cm</b></span>
    </div>
  );
}
