interface PolicyParts {
  /** Where photos go and where pictures of new designs come from. Null in the demo. */
  store: string | null;
  /** A new one for every answer. Pages that were made in advance cannot have one. */
  nonce?: string | undefined;
}

const ROBOT_CHECK = 'https://challenges.cloudflare.com';

/**
 * What a page may load and where it may send something. The shop's pages are made in advance, so their few inline
 * scripts are allowed as a kind. The portal shows what strangers typed, so there only our own scripts run.
 */
export function contentPolicy({ store, nonce }: PolicyParts): string {
  const from = store ? ` ${store}` : '';
  return [
    `default-src 'self'`,
    nonce ? `script-src 'self' 'nonce-${nonce}'` : `script-src 'self' 'unsafe-inline' ${ROBOT_CHECK}`,
    // React writes places and sizes into style attributes
    `style-src 'self' 'unsafe-inline'`,
    `img-src 'self' blob: data:${from}`,
    `connect-src 'self' blob:${from}`,
    nonce ? `frame-src 'none'` : `frame-src ${ROBOT_CHECK}`,
    `object-src 'none'`,
    `base-uri 'none'`,
    // A backup is a form that leads on to the store
    `form-action 'self'${nonce ? from : ''}`,
    // Browsers read this one only in a header
    ...(nonce ? [`frame-ancestors 'none'`] : []),
  ].join('; ');
}
