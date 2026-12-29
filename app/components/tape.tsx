interface TapeProps {
  /** The middle of the strip. */
  x: number;
  y: number;
  width: number;
  height: number;
  tilt: number;
}

/** A strip of painter's tape, torn at both ends, for use inside an SVG. */
export function Tape({ x, y, width, height, tilt }: TapeProps) {
  const left = x - width / 2;
  const top = y - height / 2;
  const tear = height * 0.14;
  const steps = [0, 1, 2, 3, 4, 5, 6, 7, 8];
  const edge = (from: number, inwards: number) =>
    steps.map((step) => `${from + (step % 2) * inwards},${top + (height * step) / 8}`);
  return (
    <polygon
      points={[...edge(left + width, -tear), ...edge(left, tear).reverse()].join(' ')}
      fill="var(--tape)"
      transform={`rotate(${tilt} ${x} ${y})`}
    />
  );
}
