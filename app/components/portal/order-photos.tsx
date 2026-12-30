import { useState } from 'react';
import { useRevalidator } from 'react-router';
import { checkPhotoFile, describePhotoProblem, HEAD_BYTES } from '~/domain/photo-file';
import { copyPhoto, openImage } from '~/lib/draw-photo';
import { saveFile } from '~/lib/save-file';
import { uploadFile } from '~/lib/upload-file';
import type { OrderItem, OrderPhoto } from '~/owner/orders';
import type { PhotoAnswer } from '~/routes/admin.photos';
import { DownloadIcon } from '../icons';
import styles from './order-photos.module.css';

interface OrderPhotosProps {
  reference: string;
  items: readonly OrderItem[];
  links: Record<string, string>;
  /** The customer said the photos come on WhatsApp. */
  later: boolean;
}

/** The customer's photos as they arrived, to download, and a place for each one that is not here. */
export function OrderPhotos({ reference, items, links, later }: OrderPhotosProps) {
  const [downloading, setDownloading] = useState(false);
  const [problem, setProblem] = useState('');
  const all = items.flatMap((item) => item.photos.map((photo, index) => ({ item, photo, index })));
  if (all.length === 0) return null;
  // One photo may be on several prints
  const files = [...new Map(all.flatMap(({ photo: { file } }) => (file ? [[file.id, file] as const] : []))).values()];
  const missing = all.filter(({ photo }) => !photo.file);
  const nameOf = (index: number) => `${reference}-photo-${index + 1}.jpg`;

  /** One after the other: a phone cannot save many files at the same moment. */
  async function downloadAll() {
    setProblem('');
    setDownloading(true);
    try {
      for (const [index, { id }] of files.entries()) {
        const answer = await fetch(links[id]!);
        if (!answer.ok) throw new Error(String(answer.status));
        saveFile(await answer.blob(), nameOf(index));
        await new Promise((resolve) => setTimeout(resolve, 300));
      }
    } catch {
      setProblem('A photo could not be downloaded. The links work for ten minutes: reload the page and try again.');
    } finally {
      setDownloading(false);
    }
  }

  return (
    <section aria-labelledby="photos-title" className={styles.photos}>
      <div className={styles.head}>
        <h2 id="photos-title">Photos</h2>
        {files.length > 1 && (
          <button type="button" className="button button-quiet" disabled={downloading} onClick={downloadAll}>
            <DownloadIcon />
            {downloading ? 'Downloading…' : `Download all ${files.length}`}
          </button>
        )}
      </div>
      <p role="alert" className={styles.problem}>{problem}</p>
      {files.length > 0 && (
        <ul className={styles.files}>
          {files.map(({ id, width, height }, index) => (
            <li key={id}>
              <a href={links[id] && `${links[id]}&download=${nameOf(index)}`} download={nameOf(index)}>
                <img src={links[id]} alt={`Number ${index + 1}, from the customer`} loading="lazy" />
                <span>{width} × {height}</span>
              </a>
            </li>
          ))}
        </ul>
      )}
      {missing.length > 0 && (
        <>
          <p className={styles.missing}>
            {missing.length === 1 ? 'One photo is' : `${missing.length} photos are`} missing, so this order cannot be printed.
            {later ? ' The customer sends them on WhatsApp. Save them on this phone, then add each one here.' : ' Ask the customer to send them again, then add them here.'}
          </p>
          <ul className={styles.places}>
            {missing.map(({ item, photo, index }) => (
              <MissingPhoto key={photo.id} photo={photo} name={`${item.title}${item.photos.length > 1 ? `, photo ${index + 1}` : ''}${photo.caption ? `: ${photo.caption}` : ''}`} />
            ))}
          </ul>
        </>
      )}
    </section>
  );
}

async function post(body: object): Promise<PhotoAnswer> {
  const answer = await fetch('/admin/photos', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  return (await answer.json()) as PhotoAnswer;
}

/** Checks the file, makes it no larger than a print can use, sends it, and gives it to the print. */
async function addPhoto(file: File, place: string): Promise<string | null> {
  const problem = checkPhotoFile(new Uint8Array(await file.slice(0, HEAD_BYTES).arrayBuffer()), file.size);
  if (problem) return describePhotoProblem(problem, file.name);
  const url = URL.createObjectURL(file);
  try {
    const { blob, width, height } = await copyPhoto(await openImage(url));
    const expected = await post({ do: 'expect', place, bytes: blob.size, width, height });
    if (!('url' in expected)) return 'problem' in expected ? expected.problem : null;
    if ((await uploadFile(expected.url, blob, () => {}, new AbortController().signal)) !== 'sent') return 'The photo did not arrive. Check your connection and try again.';
    const used = await post({ do: 'use', place, asset: expected.asset });
    return 'problem' in used ? used.problem : null;
  } catch {
    return 'This photo could not be added. Try again, or try another copy.';
  } finally {
    URL.revokeObjectURL(url);
  }
}

function MissingPhoto({ photo, name }: { photo: OrderPhoto; name: string }) {
  const [state, setState] = useState<{ busy: boolean; problem: string | null }>({ busy: false, problem: null });
  const page = useRevalidator();
  return (
    <li>
      <label className={styles.add} data-busy={state.busy || undefined}>
        <span>{name}</span>
        <strong>{state.busy ? 'Adding…' : 'Add photo'}</strong>
        <input
          type="file"
          accept="image/jpeg,image/png,image/webp"
          className="visually-hidden"
          disabled={state.busy}
          onChange={async (event) => {
            const [file] = event.target.files ?? [];
            event.target.value = '';
            if (!file) return;
            setState({ busy: true, problem: null });
            const problem = await addPhoto(file, photo.id);
            if (problem === null) await page.revalidate();
            setState({ busy: false, problem });
          }}
        />
      </label>
      <p role="alert" className={styles.problem}>{state.problem}</p>
    </li>
  );
}
