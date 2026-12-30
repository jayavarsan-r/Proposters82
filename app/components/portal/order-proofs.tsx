import { useState } from 'react';
import { FINISHED, POSTER_LABEL } from '~/domain/sizes';
import { newUuid } from '~/lib/new-id';
import { readFacts } from '~/lib/read-file';
import { PROOF_SIZES, type OrderItem, type ProofFile } from '~/owner/orders';
import { Act } from './act';
import styles from './order-proofs.module.css';

const SIZE_NAME = { ...POSTER_LABEL, card: 'Polaroid-style', strip: 'Photo strip' } as const;
const PAPER = { a3: FINISHED.a3, a4: FINISHED.a4, a6: FINISHED.a6, card: FINISHED.card, strip: FINISHED.stripWide };
const when = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', timeZone: 'Asia/Kolkata' });

/** A first guess from the shape and the pixels. The owner has the last word. */
function guessSize({ width, height }: { width: number; height: number }): ProofFile['size'] {
  const [short, long] = [Math.min(width, height), Math.max(width, height)];
  const shape = (size: ProofFile['size']) => Math.abs(short / long - PAPER[size].width / PAPER[size].height);
  const best = Math.min(...PROOF_SIZES.map(shape));
  // A3, A4 and A6 have one shape, so the pixels tell them apart
  const alike = PROOF_SIZES.filter((size) => shape(size) < best + 0.01);
  return alike.toSorted((a, b) => Math.abs(300 - short / (PAPER[a].width / 2540)) - Math.abs(300 - short / (PAPER[b].width / 2540)))[0]!;
}

/** The versions of a custom design. Only the newest counts, so a changed design needs a new yes. */
export function OrderProofs({ item: { id, proofs }, closed }: { item: OrderItem; closed: boolean }) {
  const [adding, setAdding] = useState(false);
  const [newest, ...older] = proofs;
  return (
    <div className={styles.proofs}>
      {newest ? (
        <>
          <p>
            <strong>Proof {newest.version}</strong>, {newest.approvedAt ? `approved ${when.format(new Date(newest.approvedAt))}` : 'waiting for the customer’s yes'}
          </p>
          <ul>
            {newest.files.map((file) => <li key={file.sha256}>{file.copies} × {SIZE_NAME[file.size]}, {file.name}</li>)}
          </ul>
          {older.length > 0 && <p className={styles.older}>{older.length === 1 ? 'One older version' : `${older.length} older versions`}. Only the newest is printed.</p>}
        </>
      ) : (
        <p>No proof yet. Add the finished files here and send the customer a picture on WhatsApp. The files stay on your computer.</p>
      )}
      {!closed && (
        <div className={styles.actions}>
          {newest && !newest.approvedAt && (
            <Act what="approve">
              {(busy) => (
                <>
                  <input type="hidden" name="proof" value={newest.id} />
                  <button type="submit" className="button button-quiet" disabled={busy}>The customer approved it</button>
                </>
              )}
            </Act>
          )}
          {!adding && <button type="button" className="button button-quiet" onClick={() => setAdding(true)}>{newest ? 'Add a changed version' : 'Add a proof'}</button>}
        </div>
      )}
      {adding && <NewProof item={id} onDone={() => setAdding(false)} />}
    </div>
  );
}

function NewProof({ item, onDone }: { item: string; onDone: () => void }) {
  const [id] = useState(newUuid);
  const [files, setFiles] = useState<ProofFile[]>([]);
  const [said, setSaid] = useState('');
  const change = (index: number, next: Partial<ProofFile>) => setFiles(files.map((file, at) => (at === index ? { ...file, ...next } : file)));

  async function choose(chosen: readonly File[]) {
    setSaid('Reading the files…');
    try {
      const facts = await Promise.all(chosen.map(readFacts));
      const wrong = chosen.filter((_, index) => !facts[index]).map(({ name }) => name);
      setFiles(facts.flatMap((fact) => (fact ? [{ ...fact, size: guessSize(fact), copies: 1 }] : [])));
      setSaid(wrong.length > 0 ? `Only JPEG and PNG files can be printed from here, so ${wrong.join(', ')} was left out.` : '');
    } catch (error) {
      setSaid((error as Error).message);
    }
  }

  return (
    <Act what="proof" className={styles.form} onDone={onDone}>
      {(busy) => (
        <>
          <input type="hidden" name="id" value={id} />
          <input type="hidden" name="item" value={item} />
          <input type="hidden" name="files" value={JSON.stringify(files)} />
          <label className={styles.choose}>
            Choose the print files
            <input type="file" multiple accept="image/jpeg,image/png" onChange={(event) => choose([...(event.target.files ?? [])])} />
          </label>
          <p role="status">{said}</p>
          {files.map((file, index) => (
            <fieldset key={file.sha256}>
              <legend>{file.name}</legend>
              <label>
                Size
                <select value={file.size} onChange={(event) => change(index, { size: event.target.value as ProofFile['size'] })}>
                  {PROOF_SIZES.map((size) => <option key={size} value={size}>{SIZE_NAME[size]}</option>)}
                </select>
              </label>
              <label>
                Copies
                <input type="number" min="1" max="200" value={file.copies} onChange={(event) => change(index, { copies: Math.max(1, Math.min(200, Math.round(Number(event.target.value)) || 1)) })} />
              </label>
            </fieldset>
          ))}
          <div className={styles.actions}>
            <button type="submit" className="button button-quiet" disabled={busy || files.length === 0}>{busy ? 'Saving…' : 'Save this proof'}</button>
            <button type="button" className="text-link" onClick={onDone}>Cancel</button>
          </div>
        </>
      )}
    </Act>
  );
}
