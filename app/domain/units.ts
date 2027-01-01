/** A length in hundredths of a millimetre. Always a whole number: 77.75 mm is 7775. */
export type Hmm = number;

export interface Size {
  width: Hmm;
  height: Hmm;
}

/** Converts millimetres to Hmm. Throws if the value is finer than 0.01 mm. */
export function mm(value: number): Hmm {
  const hundredths = Math.round(value * 100);
  if (Math.abs(hundredths - value * 100) > 1e-6) {
    throw new RangeError(`${value} mm is finer than a hundredth of a millimetre`);
  }
  return hundredths;
}

export function sizeMm(width: number, height: number): Size {
  return { width: mm(width), height: mm(height) };
}

/** Centimetres for people to read, without trailing zeros: 79700 is "79.7". */
export function formatCm(value: Hmm): string {
  return String(Number((value / 1000).toFixed(2)));
}

/** "11.7 × 16.5 in", for frames that are sold in inches. */
export const formatSizeInches = ({ width, height }: Size): string => `${(width / 2540).toFixed(1)} × ${(height / 2540).toFixed(1)} in`;

export function formatSizeCm({ width, height }: Size): string {
  return `${formatCm(width)} × ${formatCm(height)} cm`;
}
