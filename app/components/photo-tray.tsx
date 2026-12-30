import { useId, useSyncExternalStore, type ReactNode } from 'react';
import { MOST_PHOTOS } from '~/domain/photo-file';
import { isInAppBrowser } from '~/lib/in-app';
import type { Photo } from '~/lib/photo-box';
import type { AddPhotos } from '~/lib/use-add-photos';
import { CheckIcon, PlusIcon } from './icons';
import styles from './photo-tray.module.css';

const never = () => () => {};

interface PickButtonProps {
  adding: AddPhotos;
  className?: string;
  children: ReactNode;
}

/** Opens the phone's own photo picker. A label, because that works in every browser. */
export function PickButton({ adding, className = '', children }: PickButtonProps) {
  return (
    <label className={`${styles.pick} ${className}`} aria-disabled={adding.progress !== null || undefined}>
      {children}
      <input
        type="file"
        multiple
        accept="image/jpeg,image/png,image/webp"
        className="visually-hidden"
        disabled={adding.progress !== null}
        onChange={(event) => {
          void adding.add(event.target.files);
          // So the same photo can be picked again after it was taken off
          event.target.value = '';
        }}
      />
    </label>
  );
}

/** What is going on with the photos being added, and what did not work. */
export function AddingNews({ adding: { progress, problems }, forgetful }: { adding: AddPhotos; forgetful: boolean }) {
  const inApp = useSyncExternalStore(never, () => isInAppBrowser(navigator.userAgent), () => false);
  return (
    <div role="status" className={styles.news}>
      {progress && <p>Getting photo {progress.done + 1} of {progress.total} ready…</p>}
      {problems.map((problem) => (
        <p key={problem} className={styles.problem}>{problem}</p>
      ))}
      {(forgetful || (inApp && problems.length > 0)) && (
        <p className={styles.problem}>
          {forgetful && 'This browser does not keep photos, so finish before you close this page. '}
          {inApp && 'It works better in Chrome or Safari: tap the three dots at the top, then “Open in browser”.'}
        </p>
      )}
    </div>
  );
}

interface PhotoTrayProps {
  photos: readonly Photo[];
  adding: AddPhotos;
  forgetful: boolean;
  /** How often each photo is used here, by its id. */
  used: ReadonlyMap<string, number>;
  /** What a tap does, in words: "Print photo 3". */
  action: string;
  onPick: (photo: Photo) => void;
}

/** The photos on this phone, and the button for more. */
export function PhotoTray({ photos, adding, forgetful, used, action, onPick }: PhotoTrayProps) {
  const title = useId();
  return (
    <div className={styles.tray}>
      <div className={styles.top}>
        <h2 id={title}>Your photos</h2>
        <span>
          {photos.length} of {MOST_PHOTOS}
        </span>
      </div>
      <ul aria-labelledby={title}>
        {photos.length < MOST_PHOTOS && (
          <li>
            <PickButton adding={adding} className={styles.add!}>
              <PlusIcon />
              Add
            </PickButton>
          </li>
        )}
        {photos.map((photo, index) => {
          const times = used.get(photo.id) ?? 0;
          return (
            <li key={photo.id}>
              <button type="button" aria-label={`${action} ${index + 1}${times > 0 ? ', in use' : ''}`} data-used={times > 0 || undefined} onClick={() => onPick(photo)}>
                <img src={photo.small} alt="" />
                {times > 0 && <span className={styles.badge}>{times > 1 ? times : <CheckIcon />}</span>}
              </button>
            </li>
          );
        })}
      </ul>
      <AddingNews adding={adding} forgetful={forgetful} />
    </div>
  );
}

/** How often each photo is used. */
export function countUse(ids: readonly (string | undefined)[]): Map<string, number> {
  const used = new Map<string, number>();
  for (const id of ids) if (id) used.set(id, (used.get(id) ?? 0) + 1);
  return used;
}
