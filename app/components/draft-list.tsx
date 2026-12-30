import { useState } from 'react';
import { Link } from 'react-router';
import { formatRupees } from '~/domain/money';
import { draftLink, removeDraft, saveDraft, useDrafts, type Draft } from '~/lib/drafts';
import styles from './draft-list.module.css';

/** The walls saved in this browser. Nothing at all when there are none. */
export function DraftList({ title }: { title: string }) {
  const { drafts } = useDrafts();
  const [deleted, setDeleted] = useState<Draft | null>(null);
  if (drafts.length === 0 && !deleted) return null;

  function remove(draft: Draft) {
    if (removeDraft(draft.id)) setDeleted(draft);
  }

  function putBack({ id, ...draft }: Draft) {
    if (saveDraft(draft, id)) setDeleted(null);
  }

  return (
    <div className={styles.drafts}>
      <h2 id="drafts-title">{title}</h2>
      <ul aria-labelledby="drafts-title">
        {drafts.map((draft) => (
          <li key={draft.id}>
            <Link to={draftLink(draft)} preventScrollReset>
              {draft.name}
            </Link>
            <span>{formatRupees(draft.price)}</span>
            <button type="button" onClick={() => remove(draft)}>
              Delete<span className="visually-hidden"> {draft.name}</span>
            </button>
          </li>
        ))}
      </ul>
      {deleted && (
        <p role="status">
          “{deleted.name}” is deleted.{' '}
          <button type="button" onClick={() => putBack(deleted)}>
            Put it back
          </button>
        </p>
      )}
    </div>
  );
}
