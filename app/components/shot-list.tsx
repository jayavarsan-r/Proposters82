import { useRef, useState, type PointerEvent } from 'react';
import type { Size } from '~/domain/units';
import type { Picture } from '~/lib/own-photos';
import { ArrowIcon, GripIcon } from './icons';
import { PosterPrint } from './photo-print';
import styles from './shot-list.module.css';

interface ShotListProps {
  /** "Photo" or "January": what each space is called. */
  names: readonly string[];
  pictures: readonly (Picture | null)[];
  frame: Size;
  selected: number;
  onSelect: (index: number) => void;
  /** Takes the photo out of one space and puts it in another. The ones between move up or down. */
  onMove: (from: number, to: number) => void;
}

/** Numbered spaces in their order. Drag one by its grip, or use Move up and Move down. */
export function ShotList({ names, pictures, frame, selected, onSelect, onMove }: ShotListProps) {
  const list = useRef<HTMLOListElement>(null);
  const held = useRef<number | null>(null);
  const [dragged, setDragged] = useState<number | null>(null);

  function onPointerMove(event: PointerEvent) {
    if (held.current === null) return;
    const rows = [...list.current!.children].map((row) => row.getBoundingClientRect());
    const to = rows.findIndex((row, index) => event.clientY < row.bottom || index === rows.length - 1);
    if (to === held.current) return;
    onMove(held.current, to);
    held.current = to;
    setDragged(to);
  }
  function letGo() {
    held.current = null;
    setDragged(null);
  }

  return (
    <ol ref={list} className={styles.list}>
      {names.map((name, index) => {
        const picture = pictures[index] ?? null;
        return (
          <li key={name} data-selected={index === selected || undefined} data-dragged={index === dragged || undefined}>
            <button type="button" className={styles.space} aria-pressed={index === selected} onClick={() => onSelect(index)}>
              <span className={styles.number}>{index + 1}</span>
              <span className={styles.picture} style={{ aspectRatio: `${frame.width} / ${frame.height}` }}>
                {picture && <PosterPrint picture={picture} paper={frame} />}
              </span>
              <span>
                {name}
                {!picture && <span className={styles.empty}>Empty. Pick a photo.</span>}
              </span>
            </button>
            <button type="button" className={styles.move} aria-label={`Move up: ${name}`} disabled={index === 0} onClick={() => onMove(index, index - 1)}>
              <ArrowIcon />
            </button>
            <button type="button" className={styles.move} data-down aria-label={`Move down: ${name}`} disabled={index === names.length - 1} onClick={() => onMove(index, index + 1)}>
              <ArrowIcon />
            </button>
            {/* Only for a finger or a mouse. The two buttons beside it do the same for everyone */}
            <span
              className={styles.grip}
              onPointerDown={(event) => {
                if (event.button !== 0) return;
                held.current = index;
                setDragged(index);
                event.currentTarget.setPointerCapture(event.pointerId);
              }}
              onPointerMove={onPointerMove}
              onPointerUp={letGo}
              onPointerCancel={letGo}
            >
              <GripIcon />
            </span>
          </li>
        );
      })}
    </ol>
  );
}

/** Moves one entry and keeps the order of the others. */
export function moveEntry<Entry>(entries: readonly Entry[], from: number, to: number): Entry[] {
  const next = [...entries];
  next.splice(to, 0, ...next.splice(from, 1));
  return next;
}
