import { useState } from 'react';
import { isSpaceLength, LARGEST_SPACE, SMALLEST_SPACE, SPACES, type Over, type Space } from '~/domain/space';
import { formatCm, type Hmm } from '~/domain/units';
import { GAPS, type Gap, type WallTemplate } from '~/domain/walls';
import { PAINTS, setPaint, usePaint } from '~/lib/paint';
import { spaceFor } from '~/lib/wall-link';
import styles from './wall-editor.module.css';

interface SpacePanelProps {
  wall: WallTemplate;
  space: Space;
  /** Null on a wall arranged by hand, where every gap is the customer's own. */
  gap: Gap | null;
  onSpace: (space: Space, run?: string | null) => void;
  onGap: (gap: Gap) => void;
}

/** What the wall hangs above, how big that space is, its colour and the gap. */
export function SpacePanel({ wall, space, gap, onSpace, onGap }: SpacePanelProps) {
  const paint = usePaint();
  return (
    <>
      <fieldset>
        <legend className={styles.label}>What is it going above?</legend>
        <div className={styles.choices}>
          {(Object.keys(SPACES) as Over[]).map((over) => (
            <label key={over}>
              <input type="radio" name="over" checked={space.over === over} onChange={() => onSpace(spaceFor(wall, over))} />
              {over === 'door' ? 'On a door' : SPACES[over].label}
            </label>
          ))}
        </div>
      </fieldset>
      <div className={styles.lengths}>
        <LengthField key={`w${space.over}${space.width}`} name="Width" value={space.width} onChange={(width) => onSpace({ ...space, width, fixed: true }, 'width')} />
        <LengthField key={`h${space.over}${space.height}`} name="Height" value={space.height} onChange={(height) => onSpace({ ...space, height, fixed: true }, 'height')} />
      </div>

      <div className={styles.options}>
        <fieldset className={styles.paints}>
          <legend className={styles.label}>Wall colour</legend>
          <div>
            {PAINTS.map(({ id, name }) => (
              <label key={id} data-paint-chip={id} title={name}>
                <input type="radio" name="paint" checked={paint === id} onChange={() => setPaint(id)} />
                <span className="visually-hidden">{name}</span>
              </label>
            ))}
          </div>
        </fieldset>
        {gap !== null && (
          <fieldset>
            <legend className={styles.label}>Gap in cm</legend>
            <div className={styles.segments}>
              {GAPS.map((option) => (
                <label key={option}>
                  <input type="radio" name="gap" checked={gap === option} onChange={() => onGap(option)} />
                  {formatCm(option)}
                  <span className="visually-hidden"> cm</span>
                </label>
              ))}
            </div>
          </fieldset>
        )}
      </div>
      <p className={styles.hint}>Type your own size and we keep the posters inside it. Colours on a real wall can look different.</p>
    </>
  );
}

/** Centimetres, with at most two decimals. The wall changes once the number makes sense. */
function LengthField({ name, value, onChange }: { name: string; value: Hmm; onChange: (value: Hmm) => void }) {
  const [text, setText] = useState(formatCm(value));
  const [wrong, setWrong] = useState(false);
  const id = `space-${name.toLowerCase()}`;

  function finish() {
    const cm = /^\d{1,3}([.,]\d{1,2})?$/.test(text.trim()) ? Number(text.trim().replace(',', '.')) : NaN;
    const length = Math.round(cm * 1000);
    setWrong(!isSpaceLength(length));
    if (isSpaceLength(length) && length !== value) onChange(length);
  }

  return (
    <div>
      <label htmlFor={id}>{name}</label>
      <div>
        <input
          id={id}
          value={text}
          inputMode="decimal"
          autoComplete="off"
          enterKeyHint="done"
          maxLength={6}
          aria-invalid={wrong}
          aria-describedby={`${id}-note`}
          onChange={(event) => setText(event.target.value)}
          onBlur={finish}
          onKeyDown={(event) => {
            if (event.key === 'Enter') finish();
          }}
        />
        <span aria-hidden="true">cm</span>
      </div>
      <p id={`${id}-note`} className={wrong ? styles.error : 'visually-hidden'}>
        {wrong ? `From ${formatCm(SMALLEST_SPACE)} to ${formatCm(LARGEST_SPACE)} cm.` : 'In centimetres'}
      </p>
    </div>
  );
}
