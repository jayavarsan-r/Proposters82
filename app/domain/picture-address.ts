/**
 * Pictures from the store are shown under the shop's own address, with the name of the poster in it. The store tells
 * search engines to leave its files alone, and asks browsers to open one more connection.
 *
 * /pictures/<id>/<width>/<name>.webp
 */
export const PICTURE_WIDTHS = ['400', '800', '1600'] as const;

/** `path` is the store's own: "<id>/800.webp". */
export function pictureAddress(path: string, name: string): string {
  const [, id, width, kind] = /^([0-9a-f-]{36})\/(\d+)\.(webp|jpg)$/.exec(path) ?? [];
  if (!id) throw new Error(`${path} is no picture in the store`);
  return `/pictures/${id}/${width}/${name}.${kind}`;
}

/** The store's path of an address above, or null when it is none. So nobody can ask for any other file. */
export function storePath(id: string, width: string, name: string): string | null {
  const [, kind] = /^[a-z0-9-]{1,160}\.(webp|jpg)$/.exec(name) ?? [];
  const known = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(id) && (PICTURE_WIDTHS as readonly string[]).includes(width);
  return kind && known ? `${id}/${width}.${kind}` : null;
}

/** "Japan, wall preview" becomes "japan-wall-preview". */
export const fileName = (text: string): string =>
  text.normalize('NFD').replace(/[\u0300-\u036f'’.]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 120) || 'poster';
