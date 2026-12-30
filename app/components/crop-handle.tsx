import { useEffect, useRef, type CSSProperties, type KeyboardEvent, type PointerEvent } from 'react';
import { MOST_ZOOM, moveCrop, zoomCrop, type Crop, type PhotoSize } from '~/domain/crop';
import type { Size } from '~/domain/units';
import { MinusIcon, PlusIcon } from './icons';
import styles from './crop-handle.module.css';

interface CropHandleProps {
  photo: PhotoSize;
  /** The part of the paper the photo fills. */
  frame: Size;
  crop: Crop;
  onCrop: (crop: Crop) => void;
  /** Which photo it is: "Photo 2". */
  name: string;
  /** Where it lies on the paper, in percent. Default: all of it. */
  place?: CSSProperties | undefined;
}

const ARROWS: Record<string, readonly [number, number]> = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
};
/** Of the paper, for one press of an arrow. */
const STEP = 0.02;

/**
 * Lies on a drawn print and turns fingers, the mouse and the keyboard into a new crop. The print below
 * shows the result, so nobody ever sees another picture than the one that is printed.
 */
export function CropHandle({ photo, frame, crop, onCrop, name, place }: CropHandleProps) {
  const button = useRef<HTMLButtonElement>(null);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  // Several moves can arrive before the next drawing, and each has to start from the one before
  const now = useRef(crop);
  useEffect(() => {
    now.current = crop;
  }, [crop]);

  function change(next: Crop) {
    now.current = next;
    onCrop(next);
  }

  useEffect(() => {
    const element = button.current!;
    // Only a pinch on a trackpad. A plain wheel still scrolls the page
    const onWheel = (event: WheelEvent) => {
      if (!event.ctrlKey || now.current.fit === 'fit') return;
      event.preventDefault();
      now.current = zoomCrop(photo, frame, now.current, now.current.zoom * Math.exp(-event.deltaY / 100));
      onCrop(now.current);
    };
    element.addEventListener('wheel', onWheel, { passive: false });
    return () => element.removeEventListener('wheel', onWheel);
  }, [photo, frame, onCrop]);

  function onPointerDown(event: PointerEvent) {
    if (event.button !== 0) return;
    pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function onPointerMove(event: PointerEvent) {
    const before = pointers.current.get(event.pointerId);
    if (!before || crop.fit === 'fit') return;
    const box = event.currentTarget.getBoundingClientRect();
    const after = { x: event.clientX, y: event.clientY };
    const other = [...pointers.current].find(([id]) => id !== event.pointerId)?.[1];
    let next = now.current;
    if (other) {
      const apart = (point: { x: number; y: number }) => Math.hypot(point.x - other.x, point.y - other.y);
      next = zoomCrop(photo, frame, next, (next.zoom * apart(after)) / Math.max(1, apart(before)));
    }
    // With two fingers the middle between them moves half as far as one of them
    const share = other ? 2 : 1;
    pointers.current.set(event.pointerId, after);
    change(moveCrop(photo, frame, next, (after.x - before.x) / box.width / share, (after.y - before.y) / box.height / share));
  }

  function onKeyDown(event: KeyboardEvent) {
    const arrow = ARROWS[event.key];
    const zoom = { '+': 1.1, '=': 1.1, '-': 1 / 1.1 }[event.key];
    if (arrow) change(moveCrop(photo, frame, crop, arrow[0] * STEP, arrow[1] * STEP));
    else if (zoom) change(zoomCrop(photo, frame, crop, crop.zoom * zoom));
    else return;
    event.preventDefault();
  }

  const letGo = (event: PointerEvent) => void pointers.current.delete(event.pointerId);
  return (
    <button
      ref={button}
      type="button"
      className={styles.handle}
      data-still={crop.fit === 'fit' || undefined}
      style={place}
      aria-label={crop.fit === 'fit' ? `${name}, shown whole` : `${name}. Arrow keys move it, plus and minus zoom`}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={letGo}
      onPointerCancel={letGo}
      onKeyDown={onKeyDown}
    />
  );
}

/** Zoom with a slider, for everyone without two free fingers. */
export function ZoomSlider({ photo, frame, crop, onCrop }: Pick<CropHandleProps, 'photo' | 'frame' | 'crop' | 'onCrop'>) {
  return (
    <label className={styles.zoom}>
      <span>Zoom</span>
      <MinusIcon />
      <input
        type="range"
        min={100}
        max={MOST_ZOOM}
        step={5}
        value={crop.zoom}
        aria-valuetext={`${crop.zoom} percent`}
        onChange={(event) => onCrop(zoomCrop(photo, frame, crop, Number(event.target.value)))}
      />
      <PlusIcon />
    </label>
  );
}
