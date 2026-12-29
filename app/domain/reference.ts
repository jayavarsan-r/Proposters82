/** Letters and digits that cannot be mistaken for each other: no 0/O, 1/I/L. */
const ALPHABET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';

/** A random order reference such as PP-7K2M9Q. */
export function createReference(): string {
  let code = '';
  while (code.length < 6) {
    for (const byte of crypto.getRandomValues(new Uint8Array(12))) {
      // Bytes past the last full round would make some letters more likely, so they are skipped.
      if (byte < 248 && code.length < 6) code += ALPHABET[byte % ALPHABET.length];
    }
  }
  return `PP-${code}`;
}
