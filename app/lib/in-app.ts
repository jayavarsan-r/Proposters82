/** Browsers inside Instagram and Facebook. They cannot download files, and may forget what is saved. */
export const isInAppBrowser = (userAgent: string): boolean => /Instagram|FBAN|FBAV|FB_IAB/.test(userAgent);

export const HOW_TO_LEAVE = 'Tap the three dots at the top, then “Open in browser”. Your wall comes along in the link.';
