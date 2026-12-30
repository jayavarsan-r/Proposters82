import { useEffect, useState } from 'react';
import { checkEdges, describeEdges, EDGE_PIXELS_PER_MM, SAFE_EDGE, type EdgeFinding } from '~/domain/edges';
import { POSTER_LABEL, type PosterSize } from '~/domain/sizes';
import { paperOf } from '~/lib/own-photos';
import styles from './cut-preview.module.css';

/** Draws the picture at the size of the check and looks at its edges. */
async function look(address: string, sizes: readonly PosterSize[], wide: boolean): Promise<Partial<Record<PosterSize, EdgeFinding[]>>> {
  const image = new Image();
  // The pictures are on another address, and a page may only look into those with permission
  image.crossOrigin = 'anonymous';
  image.src = address;
  await image.decode();
  return Object.fromEntries(
    sizes.map((size) => {
      const paper = paperOf(size, wide);
      const canvas = document.createElement('canvas');
      canvas.width = Math.round((paper.width / 100) * EDGE_PIXELS_PER_MM);
      canvas.height = Math.round((paper.height / 100) * EDGE_PIXELS_PER_MM);
      const pen = canvas.getContext('2d', { willReadFrequently: true })!;
      pen.imageSmoothingQuality = 'high';
      pen.drawImage(image, 0, 0, canvas.width, canvas.height);
      return [size, checkEdges(pen.getImageData(0, 0, canvas.width, canvas.height), paper)];
    }),
  );
}

interface CutPreviewProps {
  picture: string;
  sizes: readonly PosterSize[];
  wide: boolean;
}

/** The design with the line that everything important should stay inside, and what was found outside it. */
export function CutPreview({ picture, sizes, wide }: CutPreviewProps) {
  const key = `${picture} ${sizes.join()} ${wide}`;
  const [found, setFound] = useState<{ key: string; by: Partial<Record<PosterSize, EdgeFinding[]>> | null } | null>(null);
  const [asked, setAsked] = useState<PosterSize | null>(null);
  // 4 mm is much more of a small print than of a large one, so the smallest is shown first
  const size = asked && sizes.includes(asked) ? asked : (sizes.at(-1) ?? 'a4');
  const paper = paperOf(size, wide);
  useEffect(() => {
    let here = true;
    look(picture, sizes, wide).then((by) => here && setFound({ key, by }), () => here && setFound({ key, by: null }));
    return () => {
      here = false;
    };
    // `key` stands for all three
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  const now = found?.key === key ? found : null;
  const warnings = describeEdges(now?.by?.[size] ?? []);

  return (
    <div className={styles.preview}>
      <div className={styles.print} style={{ aspectRatio: `${paper.width} / ${paper.height}` }}>
        <img src={picture} alt="" />
        <span style={{ inset: `${(SAFE_EDGE / paper.height) * 100}% ${(SAFE_EDGE / paper.width) * 100}%` }} />
      </div>
      <div className={styles.about}>
        {sizes.length > 1 && (
          <div role="group" aria-label="Look at the cut of" className={styles.sizes}>
            {sizes.map((one) => (
              <button key={one} type="button" aria-pressed={one === size} onClick={() => setAsked(one)}>
                {POSTER_LABEL[one]}{(now?.by?.[one]?.length ?? 0) > 0 && <span className={styles.dot}><span className="visually-hidden">, has a warning</span></span>}
              </button>
            ))}
          </div>
        )}
        <div role="status">
          {!now ? <p>Looking at the edges…</p>
            : !now.by ? <p>The edges could not be checked by this browser. Look at the line yourself.</p>
            : warnings.length > 0 ? warnings.map((text) => <p key={text} className={styles.warning}>{text}</p>)
            : <p>Nothing stands out within 4 mm of the edge.</p>}
        </div>
        <p className={styles.help}>The line is 4 mm from the edge of an {POSTER_LABEL[size]}. A cut can be off by that much, so text and borders belong inside it.</p>
      </div>
    </div>
  );
}
