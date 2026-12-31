import type { ReactNode, RefObject } from 'react';
import styles from './photo-gallery.module.css';

export interface GalleryPicture {
  name: string;
  /** Said with the name on the picture. Without it, the picture has no line of text. */
  about: string;
  picture: ReactNode;
  thumb: ReactNode;
}

interface PhotoGalleryProps {
  label: string;
  pictures: readonly GalleryPicture[];
  track: RefObject<HTMLDivElement | null>;
  /** The open picture, counted from 0. */
  at: number;
  onShow: (picture: number) => void;
  className?: string;
}

/** The row of pictures moves, never the page. */
export function showPicture(row: HTMLDivElement, picture: number) {
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  row.scrollTo({ left: picture * row.clientWidth, behavior: calm ? 'auto' : 'smooth' });
}

/** One picture at a time, to swipe through or to open by its small copy. */
export function PhotoGallery({ label, pictures, track, at, onShow, className = '' }: PhotoGalleryProps) {
  return (
    <div className={`${styles.gallery} ${className}`}>
      <div
        ref={track}
        className={styles.track}
        role="region"
        aria-label={label}
        // Without this the keyboard cannot scroll it
        // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex
        tabIndex={0}
        onScroll={({ currentTarget: row }) => {
          const next = Math.round(row.scrollLeft / row.clientWidth);
          if (next !== at) onShow(next);
        }}
      >
        {pictures.map(({ name, about, picture }) => (
          <figure key={name}>
            {picture}
            {about && (
              <figcaption>
                <strong>{name}</strong> {about}
              </figcaption>
            )}
          </figure>
        ))}
      </div>
      <div role="group" aria-label="Choose a picture" className={styles.thumbs}>
        {pictures.map(({ name, thumb }, picture) => (
          <button key={name} type="button" aria-label={name} aria-pressed={picture === at} onClick={() => showPicture(track.current!, picture)}>
            {thumb}
          </button>
        ))}
      </div>
    </div>
  );
}
