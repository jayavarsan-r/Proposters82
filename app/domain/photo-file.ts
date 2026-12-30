import type { PhotoSize } from './crop';

/** The photo rules from the contract, section 9. */
export const MOST_PHOTOS = 24;
export const LARGEST_PHOTO = 10 * 1024 * 1024;
/** How much of a file `checkPhotoFile` has to see. */
export const HEAD_BYTES = 12;

export type PhotoProblem = 'tooBig' | 'heic' | 'notPhoto';

/**
 * Looks at the first bytes, because a file's name and type can say anything. An iPhone photo is told
 * apart, so that we can say what to do about it.
 */
export function checkPhotoFile(head: Uint8Array, size: number): PhotoProblem | null {
  const text = String.fromCharCode(...head.subarray(0, HEAD_BYTES));
  if (text.slice(4, 8) === 'ftyp') return /^(hei|hev|mif|msf)/.test(text.slice(8)) ? 'heic' : 'notPhoto';
  const known = text.startsWith('\xff\xd8\xff') || text.startsWith('\x89PNG\r\n\x1a\n') || /^RIFF[^]{4}WEBP/.test(text);
  if (!known) return 'notPhoto';
  return size > LARGEST_PHOTO ? 'tooBig' : null;
}

/** What went wrong, and what to do now. */
export function describePhotoProblem(problem: PhotoProblem | 'broken' | 'tooMany', name: string): string {
  switch (problem) {
    case 'tooBig':
      return `${name} is over 10 MB. Send a smaller copy, for example one you saved from WhatsApp.`;
    case 'heic':
      return `${name} is an iPhone HEIC photo, which we cannot print. On the iPhone open Settings, Camera, Formats and pick “Most Compatible”, then take it again. Or take a screenshot of the photo and use that.`;
    case 'notPhoto':
      return `${name} is not a JPEG, PNG or WebP photo.`;
    case 'broken':
      return `${name} could not be opened. It may be damaged. Try another copy.`;
    case 'tooMany':
      return `${name} was left out. One order takes ${MOST_PHOTOS} photos.`;
  }
}

/**
 * The size of a JPEG, read from its first bytes. Null when this is no JPEG, or when it hides its size
 * behind a lot of other data. The browser writes every photo again before it sends it, so ours do not.
 */
export function readJpegSize(head: Uint8Array): PhotoSize | null {
  if (head[0] !== 0xff || head[1] !== 0xd8) return null;
  let at = 2;
  while (at + 9 <= head.length) {
    if (head[at] !== 0xff) return null;
    const marker = head[at + 1]!;
    const length = head[at + 2]! * 256 + head[at + 3]!;
    // C0 to CF start a picture, except for three that are tables
    if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) {
      const height = head[at + 5]! * 256 + head[at + 6]!;
      const width = head[at + 7]! * 256 + head[at + 8]!;
      return width > 0 && height > 0 ? { width, height } : null;
    }
    if (length < 2) return null;
    at += 2 + length;
  }
  return null;
}

/** The size of a JPEG or PNG. Print files are one of the two. */
export function readImageSize(head: Uint8Array): PhotoSize | null {
  const png = head.length >= 24 && String.fromCharCode(...head.subarray(0, 8)) === '\x89PNG\r\n\x1a\n';
  if (!png) return readJpegSize(head);
  const view = new DataView(head.buffer, head.byteOffset);
  return { width: view.getUint32(16), height: view.getUint32(20) };
}
