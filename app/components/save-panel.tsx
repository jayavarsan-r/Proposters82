import { useState, type FormEvent } from 'react';
import { makeGuide } from '~/domain/hanging-guide';
import type { Paise } from '~/domain/money';
import { whatsappShareLink } from '~/domain/order-message';
import type { Hmm } from '~/domain/units';
import { EMPTY_WALL, type WallLayout, type WallTemplate } from '~/domain/walls';
import { LONGEST_NAME, MOST_DRAFTS, saveDraft, useDrafts } from '~/lib/drafts';
import { HOW_TO_LEAVE, isInAppBrowser } from '~/lib/in-app';
import { wallLink, type WallState } from '~/lib/wall-link';
import { DraftList } from './draft-list';
import styles from './wall-editor.module.css';

interface SavePanelProps {
  wall: WallTemplate;
  state: WallState;
  layout: WallLayout;
  /** Where the set hangs in its space. Null when it does not fit. */
  start: { x: Hmm; y: Hmm } | null;
  titles: readonly string[];
  price: Paise;
  /** The draft this wall was opened from. */
  openDraft: string | null;
}

/** Keep the wall on this phone, send its link, or take the hanging guide. Only shown after a tap. */
export function SavePanel({ wall, state, layout, start, titles, price, openDraft }: SavePanelProps) {
  const { drafts } = useDrafts();
  const [current, setCurrent] = useState(openDraft);
  const opened = drafts.find(({ id }) => id === current);
  const [name, setName] = useState(opened?.name ?? (wall.slug === EMPTY_WALL.slug ? 'My wall' : `My ${wall.name}`));
  const [said, setSaid] = useState({ about: '', text: '' });
  const inApp = isInAppBrowser(navigator.userAgent);
  const link = wallLink(wall, { ...state, selected: -1 });
  const address = window.location.origin + link;
  const says = (about: string) => (
    <p role="status" className={styles.hint}>
      {said.about === about ? said.text : ''}
    </p>
  );

  if (state.designs.length === 0) return <p className={styles.hint}>Hang a poster first. Then you can save and share your wall.</p>;

  function save(event: FormEvent) {
    event.preventDefault();
    const wanted = name.trim();
    if (!wanted) return setSaid({ about: 'save', text: 'Give your wall a name first.' });
    const again = opened?.name === wanted ? opened.id : undefined;
    if (!again && drafts.length >= MOST_DRAFTS) {
      return setSaid({ about: 'save', text: `You have ${MOST_DRAFTS} saved walls. Delete one first.` });
    }
    const id = saveDraft({ name: wanted, link, price }, again);
    if (id) setCurrent(id);
    setSaid({
      about: 'save',
      text: id
        ? `“${wanted}” is saved in this browser.`
        : `This browser did not save it. ${inApp ? HOW_TO_LEAVE : 'Copy the link instead: it holds your wall.'}`,
    });
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(address);
      setSaid({ about: 'share', text: 'Copied.' });
    } catch {
      setSaid({ about: 'share', text: 'This browser cannot copy. The link is in the address bar.' });
    }
  }

  async function download() {
    const { writeGuidePdf } = await import('~/lib/guide-pdf');
    const guideName = opened?.name ?? wall.name;
    const pdf = writeGuidePdf(makeGuide(layout, titles), { name: guideName, start, space: state.space });
    const url = URL.createObjectURL(new Blob([pdf], { type: 'application/pdf' }));
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `${wall.slug === EMPTY_WALL.slug ? 'my-wall' : wall.slug}-hanging-guide.pdf`;
    anchor.click();
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
    setSaid({ about: 'guide', text: 'The guide is in your downloads.' });
  }

  return (
    <>
      <form className={styles.save} onSubmit={save} noValidate>
        <label htmlFor="draft-name">Save it in this browser as</label>
        <div>
          <input id="draft-name" value={name} maxLength={LONGEST_NAME} autoComplete="off" enterKeyHint="done" onChange={(event) => setName(event.target.value)} />
          <button type="submit" className={styles.action}>
            {opened && opened.name === name.trim() ? 'Save again' : 'Save'}
          </button>
        </div>
        {says('save')}
      </form>
      <DraftList title="Saved walls" />

      <div className={styles.block}>
        <h2 className={styles.label}>Send it to yourself, or a friend</h2>
        <div className={styles.actions}>
          <a className={styles.action} href={whatsappShareLink(`My poster wall: ${address}`)} target="_blank" rel="noopener noreferrer">
            Send to my WhatsApp
          </a>
          <button type="button" className={styles.action} onClick={copy}>
            Copy link
          </button>
        </div>
        {says('share')}
      </div>

      <div className={styles.block}>
        <h2 className={styles.label}>Hanging guide</h2>
        <p className={styles.hint}>One A4 page that shows where each poster goes, in cm.</p>
        {inApp ? (
          <p className={styles.hint}>This app cannot download files. {HOW_TO_LEAVE}</p>
        ) : (
          <button type="button" className={styles.action} onClick={download}>
            Download the guide
          </button>
        )}
        {says('guide')}
      </div>
    </>
  );
}
