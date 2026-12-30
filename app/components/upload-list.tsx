import { useEffect, useRef } from 'react';
import { isInAppBrowser } from '~/lib/in-app';
import type { Photo } from '~/lib/photo-box';
import type { Sending } from '~/lib/use-send-order';
import styles from './upload-list.module.css';

interface UploadListProps {
  sending: readonly Sending[];
  photos: readonly Photo[];
  saving: boolean;
  onRetry: (photo: string) => void;
  onCancel: () => void;
}

/** Each photo on its way to the shop, with its own way to try again. */
export function UploadList({ sending, photos, saving, onRetry, onCancel }: UploadListProps) {
  const box = useRef<HTMLElement>(null);
  const sent = sending.filter(({ state }) => state === 'sent').length;
  const failed = sending.some(({ state }) => state === 'failed');
  // The button that was pressed is far below on a long bag
  useEffect(() => box.current?.focus({ preventScroll: false }), []);

  return (
    <section ref={box} tabIndex={-1} className={styles.box} aria-label="Sending your photos">
      <h2>{saving ? 'Saving your order…' : 'Sending your photos'}</h2>
      <p role="status">{sent} of {sending.length} sent. {failed ? 'One or more did not arrive.' : 'Keep this page open.'}</p>
      <ul>
        {sending.map(({ photo, state, part }, index) => {
          const picture = photos.find(({ id }) => id === photo);
          const name = `Photo ${index + 1}`;
          const percent = Math.round(part * 100);
          return (
            <li key={photo} data-state={state}>
              {picture ? <img src={picture.small} alt="" /> : <span />}
              <div>
                <span>{name}</span>
                <progress value={state === 'sent' ? 100 : percent} max={100} aria-label={name} />
              </div>
              {state === 'failed' ? (
                <button type="button" onClick={() => onRetry(photo)}>
                  Try again<span className="visually-hidden">: {name}</span>
                </button>
              ) : (
                <span className={styles.state}>{state === 'sent' ? 'Sent' : state === 'going' ? `${percent}%` : 'Waiting'}</span>
              )}
            </li>
          );
        })}
      </ul>
      {failed && isInAppBrowser(navigator.userAgent) && (
        <p>Does it keep failing? Tap the three dots at the top, then “Open in browser”, and pick your photos again there.</p>
      )}
      {!saving && <button type="button" className={styles.stop} onClick={onCancel}>Stop and go back to my bag</button>}
    </section>
  );
}
