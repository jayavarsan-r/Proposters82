import { useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react';
import { boundsOf, checkPlace, snapPlace, type FreePrint } from '~/domain/arrange';
import type { Product } from '~/domain/catalogue';
import type { PosterSize } from '~/domain/sizes';
import { SPACES, type Space } from '~/domain/space';
import { formatCm, mm, type Hmm, type Size } from '~/domain/units';
import { posterSet } from '~/lib/poster-image';
import { SLIP, useZoom } from '~/lib/use-zoom';
import { MinusIcon, PlusIcon } from './icons';
import { BELOW, Scenery } from './scenery';
import styles from './wall-stage.module.css';

const MARGIN = mm(50);
const ABOVE = mm(45);

export interface HungPrint extends Size {
  size: PosterSize;
  x: Hmm;
  y: Hmm;
  product: Product;
  /** What a screen reader says for it. */
  label: string;
}

interface WallStageProps {
  space: Space;
  /** Measured from the top left of the space. */
  prints: readonly HungPrint[];
  selected: number;
  /** The same prints as they can be moved. */
  movable: readonly FreePrint[];
  /** Placed one by one, so the edge of the wall matters. */
  byHand: boolean;
  /** The highest a ready wall reaches at any gap, so the picture stays put when the gap changes. */
  highest: Hmm | null;
  /** The designs the page opened with. Only later ones fade in. */
  firstDesigns: readonly string[];
  onSelect: (index: number) => void;
  /** `over` is the print it was dropped on, or -1. */
  onDrop: (index: number, place: { x: Hmm; y: Hmm }, over: number) => void;
  onNudge: (index: number, dx: number, dy: number) => void;
  onRemove: (index: number) => void;
  /** What is under the picture: Undo, Redo and how the wall fits. */
  children: ReactNode;
}

interface Drag {
  index: number;
  x: Hmm;
  y: Hmm;
  /** The print under its middle: letting go swaps the two. -1 when there is none. */
  over: number;
  bad: boolean;
}

const ARROWS: Record<string, readonly [number, number]> = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
};

/** The room with the wall in it, at one true scale. Prints are buttons, so everything has a name. */
export function WallStage({
  space,
  prints,
  selected,
  movable,
  byHand,
  highest,
  firstDesigns,
  onSelect,
  onDrop,
  onNudge,
  onRemove,
  children,
}: WallStageProps) {
  const { zoom, frame, zoomBy, handlers, mostZoom } = useZoom(() => onSelect(-1));
  const scene = useRef<HTMLDivElement>(null);
  const held = useRef<{ pointer: number; index: number; x: number; y: number } | null>(null);
  const dragged = useRef(false);
  const [drag, setDrag] = useState<Drag | null>(null);

  const set = boundsOf(prints);
  const left = Math.min(0, set.x) - MARGIN;
  const top = (highest === null || SPACES[space.over].clear === 0 ? Math.min(0, set.y) : Math.min(highest, set.y)) - ABOVE;
  const view = {
    width: Math.max(space.width, set.x + set.width) + MARGIN - left,
    height: Math.max(space.height, set.y + set.height) + mm(BELOW[space.over]) - top,
  };
  const across = (value: number) => `${(value / view.width) * 100}%`;
  const down = (value: number) => `${(value / view.height) * 100}%`;
  const roomForRuler = prints.length > 0 && !drag && space.height - set.y - set.height >= mm(110);

  function place(event: PointerEvent, { index, x, y }: { index: number; x: number; y: number }): Drag {
    const print = movable[index]!;
    const scale = view.width / scene.current!.getBoundingClientRect().width;
    const at = {
      ...print,
      x: Math.round(print.x + (event.clientX - x) * scale),
      y: Math.round(print.y + (event.clientY - y) * scale),
    };
    const middle = { x: at.x + prints[index]!.width / 2, y: at.y + prints[index]!.height / 2 };
    const over = prints.findIndex(
      (other, slot) =>
        slot !== index &&
        middle.x > other.x && middle.x < other.x + other.width &&
        middle.y > other.y && middle.y < other.y + other.height,
    );
    if (over >= 0) return { index, x: at.x, y: at.y, over, bad: false };
    const snapped = snapPlace(at, movable.filter((_, other) => other !== index), space);
    return { index, ...snapped, over, bad: checkPlace({ ...at, ...snapped }, movable, space, index) !== null };
  }

  function letGo() {
    held.current = null;
    setDrag(null);
  }

  function onPointerDown(event: PointerEvent, index: number) {
    dragged.current = false;
    if (held.current && held.current.pointer !== event.pointerId) return letGo();
    // With a finger only the chosen print moves, so the page can still be scrolled from the others
    if (!event.isPrimary || event.button !== 0 || (event.pointerType !== 'mouse' && index !== selected)) return;
    held.current = { pointer: event.pointerId, index, x: event.clientX, y: event.clientY };
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function onPointerMove(event: PointerEvent) {
    const from = held.current;
    if (!from || from.pointer !== event.pointerId) return;
    if (!drag && Math.hypot(event.clientX - from.x, event.clientY - from.y) < SLIP) return;
    dragged.current = true;
    setDrag(place(event, from));
  }

  function onPointerUp(event: PointerEvent) {
    const from = held.current;
    if (!from || from.pointer !== event.pointerId) return;
    if (dragged.current) {
      const { index, x, y, over } = place(event, from);
      onDrop(index, { x, y }, over);
    }
    letGo();
  }

  function onKeyDown(event: KeyboardEvent, index: number) {
    const arrow = ARROWS[event.key];
    if (arrow) onNudge(index, ...arrow);
    else if (event.key === 'Delete' || event.key === 'Backspace') onRemove(index);
    else if (event.key === 'Escape') onSelect(-1);
    else return;
    event.preventDefault();
  }

  /** The middle of the chosen print, or of the picture, as a part of the frame. */
  function lookAt() {
    const print = prints[selected];
    const room = frame.current?.getBoundingClientRect();
    const picture = scene.current?.getBoundingClientRect();
    if (!print || !room || !picture) return { x: 0.5, y: 0.5 };
    const x = picture.left + ((print.x + print.width / 2 - left) / view.width) * picture.width;
    const y = picture.top + ((print.y + print.height / 2 - top) / view.height) * picture.height;
    return {
      x: ((x - room.left) / room.width - zoom.x) / zoom.scale,
      y: ((y - room.top) / room.height - zoom.y) / zoom.scale,
    };
  }

  return (
    <div className={styles.stage}>
      <div
        ref={frame}
        className={styles.room}
        data-zoomed={zoom.scale > 1 || undefined}
        {...handlers}
        onPointerDownCapture={() => {
          // A second finger means zoom, wherever it lands
          if (held.current) letGo();
        }}
      >
        <div
          className={styles.canvas}
          style={{ transform: `translate(${zoom.x * 100}%, ${zoom.y * 100}%) scale(${zoom.scale})`, '--zoom': zoom.scale } as CSSProperties}
        >
          <div
            ref={scene}
            className={styles.scene}
            style={{ aspectRatio: `${view.width} / ${view.height}`, '--tall': view.height / view.width } as CSSProperties}
          >
            <svg
              className={styles.scenery}
              viewBox={`${left / 100} ${top / 100} ${view.width / 100} ${view.height / 100}`}
              aria-hidden="true"
            >
              <Scenery space={space} />
              {byHand && (
                <rect className={styles.edge} width={space.width / 100} height={space.height / 100} vectorEffect="non-scaling-stroke" />
              )}
            </svg>
            {prints.map((print, index) => {
              const moving = drag?.index === index ? drag : null;
              const { x, y } = moving ?? print;
              // The same design keeps its button, so it glides when the wall is arranged again
              const again = prints.slice(0, index).filter(({ product }) => product === print.product).length;
              return (
                <button
                  key={`${print.product.slug} ${again}`}
                  type="button"
                  className={styles.print}
                  data-print={print.product.slug}
                  aria-pressed={index === selected}
                  aria-label={print.label}
                  data-target={drag?.over === index || undefined}
                  data-moving={moving ? (moving.bad ? 'bad' : 'good') : undefined}
                  onClick={() => {
                    if (!dragged.current) onSelect(index);
                  }}
                  onPointerDown={(event) => onPointerDown(event, index)}
                  onPointerMove={onPointerMove}
                  onPointerUp={onPointerUp}
                  onPointerCancel={letGo}
                  onKeyDown={(event) => onKeyDown(event, index)}
                  style={{ left: across(x - left), top: down(y - top), width: across(print.width), height: down(print.height) }}
                >
                  <img
                    className={firstDesigns.includes(print.product.slug) ? undefined : styles.swapped}
                    src={print.product.image}
                    srcSet={posterSet(print.product)}
                    sizes={`calc(${((print.width / view.width) * zoom.scale).toFixed(2)} * min(100vw, 700px))`}
                    alt=""
                    draggable={false}
                    fetchPriority="high"
                  />
                </button>
              );
            })}
            {roomForRuler && (
              <div className={styles.ruler} style={{ left: across(set.x - left), width: across(set.width), top: `calc(${down(set.y + set.height - top)} + max(${down(mm(48))}, 24px))` }}>
                <p>{formatCm(set.width)} cm</p>
              </div>
            )}
          </div>
        </div>
      </div>
      <div className={styles.zoom}>
        <button type="button" aria-label="Zoom in" disabled={mostZoom} onClick={() => zoomBy(1.5, lookAt())}>
          <PlusIcon />
        </button>
        <button type="button" aria-label="Zoom out" disabled={zoom.scale <= 1} onClick={() => zoomBy(1 / 1.5, lookAt())}>
          <MinusIcon />
        </button>
      </div>
      {children}
    </div>
  );
}

