import { readImageSize } from '~/domain/photo-file';

/** Enough for the size of a picture, also behind a long colour profile. */
const HEAD = 1024 * 1024;

export interface FileFacts {
  name: string;
  bytes: number;
  sha256: string;
  width: number;
  height: number;
}

const hex = (bytes: ArrayBuffer) => Array.from(new Uint8Array(bytes), (byte) => byte.toString(16).padStart(2, '0')).join('');

/** The fingerprint of a file: another file, even a slightly different one, has another. */
export async function fingerprint(file: Blob): Promise<string> {
  // Browsers offer this only on https and on this computer itself
  if (!crypto.subtle) throw new Error('This page needs a secure address (https) to check files.');
  return hex(await crypto.subtle.digest('SHA-256', await file.arrayBuffer()));
}

/** What the portal remembers of a print file. Null when it is no JPEG or PNG. */
export async function readFacts(file: File): Promise<FileFacts | null> {
  const size = readImageSize(new Uint8Array(await file.slice(0, HEAD).arrayBuffer()));
  return size && { name: file.name, bytes: file.size, sha256: await fingerprint(file), ...size };
}
