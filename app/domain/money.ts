/** Money in paise. Always a whole number: ₹249 is 24900. */
export type Paise = number;

export function rupees(value: number): Paise {
  const paise = Math.round(value * 100);
  if (Math.abs(paise - value * 100) > 1e-6) {
    throw new RangeError(`₹${value} is finer than one paisa`);
  }
  return paise;
}

/** "₹249". The shop shows no decimals, so a price must be a whole number of rupees. */
export function formatRupees(value: Paise): string {
  if (value % 100 !== 0) throw new RangeError(`${value} paise is not a whole number of rupees`);
  return `₹${(value / 100).toLocaleString('en-IN')}`;
}
