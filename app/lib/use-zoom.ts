import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';

export interface Zoom {
  scale: number;
  /** How far the picture is moved, as a part of the frame. Never more than leaves the frame filled. */
  x: number;
  y: number;
}
interface Point {
  x: number;
  y: number;
}

const FIT: Zoom = { scale: 1, x: 0, y: 0 };
const MOST = 4;
/** A finger or mouse may slip this many pixels and still be a tap. */
export const SLIP = 6;

/** Zooms so that what was under `from` is under `to`. Both are parts of the frame, 0 to 1. */
export function zoomAt(zoom: Zoom, factor: number, from: Point, to: Point = from): Zoom {
  const scale = Math.min(MOST, Math.max(1, zoom.scale * factor));
  const along = (axis: 'x' | 'y') => {
    const moved = to[axis] - ((from[axis] - zoom[axis]) / zoom.scale) * scale;
    return Math.min(0, Math.max(1 - scale, moved));
  };
  return { scale, x: along('x'), y: along('y') };
}

/**
 * Zoom and pan inside a frame: two fingers, a trackpad pinch, or the mouse on an empty part. One
 * finger is left alone, so the page still scrolls. It only changes the view, never a measurement.
 */
export function useZoom(onTapEmpty: () => void) {
  const frame = useRef<HTMLDivElement>(null);
  const pointers = useRef(new Map<number, Point>());
  const slipped = useRef(false);
  const [zoom, setZoom] = useState(FIT);

  useEffect(() => {
    const element = frame.current;
    if (!element) return;
    // React's own listeners cannot stop the browser from scrolling or zooming the page
    const onTouchMove = (event: TouchEvent) => {
      if (event.touches.length > 1) event.preventDefault();
    };
    const onWheel = (event: WheelEvent) => {
      if (!event.ctrlKey) return;
      event.preventDefault();
      const box = element.getBoundingClientRect();
      const at = { x: (event.clientX - box.left) / box.width, y: (event.clientY - box.top) / box.height };
      setZoom((now) => zoomAt(now, Math.exp(-event.deltaY / 100), at));
    };
    element.addEventListener('touchmove', onTouchMove, { passive: false });
    element.addEventListener('wheel', onWheel, { passive: false });
    return () => {
      element.removeEventListener('touchmove', onTouchMove);
      element.removeEventListener('wheel', onWheel);
    };
  }, []);

  function read(event: ReactPointerEvent): Point {
    const box = frame.current!.getBoundingClientRect();
    return { x: (event.clientX - box.left) / box.width, y: (event.clientY - box.top) / box.height };
  }

  const isEmpty = (target: EventTarget) => !(target as Element).closest('button');

  function onPointerDown(event: ReactPointerEvent) {
    if (pointers.current.size === 0) slipped.current = false;
    pointers.current.set(event.pointerId, read(event));
    if (event.pointerType === 'mouse' && isEmpty(event.target)) event.currentTarget.setPointerCapture(event.pointerId);
  }

  function onPointerMove(event: ReactPointerEvent) {
    const before = pointers.current.get(event.pointerId);
    if (!before) return;
    const now = read(event);
    const others = [...pointers.current].filter(([id]) => id !== event.pointerId).map(([, point]) => point);
    const box = frame.current!.getBoundingClientRect();
    const pixels = (a: Point, b: Point) => Math.hypot((a.x - b.x) * box.width, (a.y - b.y) * box.height);
    const [other] = others;
    if (other) {
      const middle = (a: Point) => ({ x: (a.x + other.x) / 2, y: (a.y + other.y) / 2 });
      const factor = pixels(now, other) / Math.max(1, pixels(before, other));
      slipped.current = true;
      setZoom((zoomed) => zoomAt(zoomed, factor, middle(before), middle(now)));
    } else if (event.pointerType === 'mouse' && event.currentTarget.hasPointerCapture(event.pointerId)) {
      if (!slipped.current && pixels(before, now) < SLIP) return;
      slipped.current = true;
      setZoom((zoomed) => zoomAt(zoomed, 1, before, now));
    } else {
      if (pixels(before, now) >= SLIP) slipped.current = true;
      return;
    }
    pointers.current.set(event.pointerId, now);
  }

  function onPointerUp(event: ReactPointerEvent) {
    const known = pointers.current.delete(event.pointerId);
    if (known && !slipped.current && isEmpty(event.target)) onTapEmpty();
  }

  return {
    zoom,
    frame,
    /** Zooms in or out around a point of the picture, 0 to 1, and brings it to the middle. */
    zoomBy(factor: number, point: Point) {
      setZoom((now) => {
        const from = { x: now.x + point.x * now.scale, y: now.y + point.y * now.scale };
        return zoomAt(now, factor, from, { x: 0.5, y: 0.5 });
      });
    },
    handlers: {
      onPointerDown,
      onPointerMove,
      onPointerUp,
      onPointerCancel: (event: ReactPointerEvent) => void pointers.current.delete(event.pointerId),
    },
    mostZoom: zoom.scale >= MOST,
  };
}
